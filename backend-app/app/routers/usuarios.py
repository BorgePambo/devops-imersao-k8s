from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Usuario
from app.schemas import UsuarioCreate, UsuarioResponse

router = APIRouter(prefix="/cadastro", tags=["cadastro"])


@router.post(
    "",
    response_model=UsuarioResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Cadastrar novo usuário",
)
def cadastrar_usuario(payload: UsuarioCreate, db: Session = Depends(get_db)):
    """Recebe os dados do formulário, valida e persiste no banco."""

    usuario = Usuario(
        nome=payload.nome,
        email=payload.email,
        telefone=payload.telefone,
        profissao=payload.profissao,
    )

    db.add(usuario)
    try:
        db.commit()
        db.refresh(usuario)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="E-mail já cadastrado.",
        )

    return usuario


@router.get(
    "",
    response_model=list[UsuarioResponse],
    summary="Listar usuários cadastrados",
)
def listar_usuarios(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista os cadastros com paginação simples."""
    return db.query(Usuario).order_by(Usuario.criado_em.desc()).offset(skip).limit(limit).all()
