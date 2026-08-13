from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator


class UsuarioCreate(BaseModel):
    """Payload recebido pelo endpoint POST /cadastro."""

    nome: str
    email: EmailStr
    telefone: str
    profissao: str

    @field_validator("nome", "telefone", "profissao", mode="before")
    @classmethod
    def nao_vazio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Campo obrigatório não pode estar vazio.")
        return v

    @field_validator("nome")
    @classmethod
    def nome_valido(cls, v: str) -> str:
        if len(v) < 2:
            raise ValueError("Nome deve ter ao menos 2 caracteres.")
        if len(v) > 150:
            raise ValueError("Nome deve ter no máximo 150 caracteres.")
        return v

    @field_validator("telefone")
    @classmethod
    def telefone_valido(cls, v: str) -> str:
        digits = "".join(filter(str.isdigit, v))
        if len(digits) < 8:
            raise ValueError("Telefone inválido.")
        return v

    @field_validator("profissao")
    @classmethod
    def profissao_valida(cls, v: str) -> str:
        if len(v) > 150:
            raise ValueError("Profissão deve ter no máximo 150 caracteres.")
        return v


class UsuarioResponse(BaseModel):
    """Payload retornado após criação bem-sucedida."""

    id: int
    nome: str
    email: str
    telefone: str
    profissao: str
    criado_em: datetime

    model_config = {"from_attributes": True}
