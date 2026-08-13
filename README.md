# Imersão DevOps — projeto-devops-kub2

Landing page da **Imersão DevOps 2026** com stack completa: frontend estático, API REST em Python/FastAPI, banco PostgreSQL — tudo containerizado com Docker Compose para desenvolvimento local e com manifests Kubernetes prontos para rodar num cluster Kind.

---

## Estrutura do projeto

```
projeto-devops-kub2/
├── website/                        # Frontend estático
│   ├── index.html
│   ├── css/style.css
│   └── js/script.js                # Integração com a API via fetch
│
├── backend/                        # API REST Python/FastAPI
│   ├── app/
│   │   ├── config.py               # Configurações via variáveis de ambiente
│   │   ├── database.py             # Engine SQLAlchemy + sessão
│   │   ├── models.py               # Modelo ORM — tabela `usuarios`
│   │   ├── schemas.py              # Validação Pydantic
│   │   ├── main.py                 # App FastAPI + CORS
│   │   └── routers/
│   │       └── usuarios.py         # POST/GET /api/cadastro
│   ├── Dockerfile                  # Multi-stage build (builder + runtime)
│   └── requirements.txt
│
├── kubernets/                      # Manifests Kubernetes
│   ├── frontend-deployment.yaml    # 2 réplicas do frontend
│   ├── frontend-service.yaml       # ClusterIP porta 80
│   ├── frontend-configmap.yaml     # nginx.conf injetado via ConfigMap
│   ├── backend-deployment.yaml     # 2 réplicas do backend
│   ├── backend-service.yaml        # ClusterIP porta 8000
│   ├── ingress.yaml                # Ingress → imersao.local
│   └── postgres/
│       ├── postgres-deployment.yaml
│       ├── postgres-service.yaml   # ClusterIP porta 5432
│       ├── postgres-secret.yaml    # Credenciais do banco
│       ├── postgres-pv.yaml        # PersistentVolume 5Gi (hostPath)
│       └── postgres-pvc.yaml       # PersistentVolumeClaim 5Gi
│
├── data/postgres/                  # Volume local montado no cluster Kind
├── docker-compose.yml              # Sobe os 3 serviços localmente
├── nginx.conf                      # Config Nginx (Docker Compose)
├── Dockerfile                      # Imagem do frontend (nginx:alpine)
├── namespace.yaml                  # Namespace: imersao-devops
├── kind-cluster.yml                # Config do cluster Kind (1 control-plane + 2 workers)
├── .env                            # Variáveis de ambiente (não commitar em produção)
└── README.md
```

---

## Arquitetura

```
Navegador
   │
   ▼ porta 80 (Docker) / imersao.local (K8s)
 Nginx (frontend)
   ├── /            → website/ (HTML, CSS, JS)
   ├── /api/*       → backend:8000 (FastAPI)
   └── /health      → backend:8000/health
                           │
                           ▼
                      PostgreSQL 16
                    (banco: cadastro)
```

### Kubernetes

```
Ingress (imersao.local)
   │
   ▼
Service: frontend (ClusterIP :80)
   │
   ▼
Deployment: frontend (2 réplicas — nginx:alpine)
   │ proxy /api/*
   ▼
Service: backend (ClusterIP :8000)
   │
   ▼
Deployment: backend (2 réplicas — FastAPI)
   │
   ▼
Service: postgres (ClusterIP :5432)
   │
   ▼
Deployment: postgres (1 réplica — postgres:16-alpine)
   │
   ▼
PersistentVolumeClaim → PersistentVolume (hostPath /data/postgres, 5Gi)
```

---

## Como rodar

### Pré-requisitos

- Docker 24+
- Docker Compose v2+
- Kind + kubectl *(apenas para K8s)*

---

### Opção 1 — Docker Compose (desenvolvimento local)

**1. Configure o ambiente**

```bash
cp .env.example .env
nano .env   # defina POSTGRES_PASSWORD e demais variáveis
```

**2. Suba os containers**

```bash
docker compose up --build
```

Os serviços sobem na ordem correta automaticamente: **postgres → backend → frontend**.

**3. Acesse**

| Serviço | URL |
|---|---|
| Frontend | http://localhost |
| API docs (Swagger) | http://localhost:8000/docs |
| Health check | http://localhost/health |

---

### Opção 2 — Kubernetes com Kind (local)

**1. Crie o cluster**

```bash
kind create cluster --config kind-cluster.yml
```

O cluster sobe com:
- 1 control-plane (portas 80 e 443 mapeadas para o host)
- 2 workers
- Volume do PostgreSQL montado em `/data/postgres`

**2. Carregue as imagens no cluster**

As imagens precisam estar disponíveis localmente e ser carregadas no Kind antes de aplicar os manifests (as imagens usam `imagePullPolicy: IfNotPresent`):

```bash
# Build das imagens
docker build -t projeto-devops-frontend:latest .
docker build -t projeto-devops-kub1-backend:latest ./backend

# Carrega no cluster Kind
kind load docker-image projeto-devops-frontend:latest --name imersao-cluster
kind load docker-image projeto-devops-kub1-backend:latest --name imersao-cluster
```

**3. Aplique os manifests**

```bash
# Namespace
kubectl apply -f namespace.yaml

# Postgres (ordem importa: secret e volume antes do deployment)
kubectl apply -f kubernets/postgres/postgres-secret.yaml
kubectl apply -f kubernets/postgres/postgres-pv.yaml
kubectl apply -f kubernets/postgres/postgres-pvc.yaml
kubectl apply -f kubernets/postgres/postgres-deployment.yaml
kubectl apply -f kubernets/postgres/postgres-service.yaml

# Backend e Frontend
kubectl apply -f kubernets/

# Ou tudo de uma vez (após o namespace)
kubectl apply -f kubernets/postgres/
kubectl apply -f kubernets/
```

**4. Configure o DNS local**

```bash
echo "127.0.0.1 imersao.local" | sudo tee -a /etc/hosts
```

**5. Instale o Ingress Controller (nginx)**

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# Aguarde estar pronto
kubectl wait --namespace ingress-nginx \
  --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller \
  --timeout=90s
```

**6. Acesse**

| Serviço | URL |
|---|---|
| Frontend | http://imersao.local |
| Health check | http://imersao.local/health |

**Verificar status dos pods:**

```bash
kubectl get pods -n imersao-devops
kubectl get services -n imersao-devops
kubectl get ingress -n imersao-devops
```

---

## API — Endpoints

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/api/cadastro` | Cadastra novo usuário |
| `GET` | `/api/cadastro` | Lista todos os cadastros |
| `GET` | `/health` | Health check |

**Payload POST `/api/cadastro`:**

```json
{
  "nome": "Maria Silva",
  "email": "maria@exemplo.com",
  "telefone": "11999998888",
  "profissao": "Desenvolvedora"
}
```

---

## Variáveis de ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `POSTGRES_DB` | Nome do banco | `cadastro` |
| `POSTGRES_USER` | Usuário do banco | — |
| `POSTGRES_PASSWORD` | Senha do banco | — |
| `POSTGRES_HOST` | Host do banco | `postgres` |
| `POSTGRES_PORT` | Porta do banco | `5432` |
| `APP_ENV` | Ambiente | `production` |
| `ALLOWED_ORIGINS` | Origens CORS permitidas (`,` separadas) | `*` |

> No Kubernetes as credenciais do banco são gerenciadas pelo `postgres-secret.yaml`. Para produção, use um gerenciador de secrets (ex: Vault, AWS Secrets Manager) em vez de `stringData` em texto claro.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | HTML · CSS · JavaScript · Nginx 1.27 (alpine) |
| Backend | Python 3.12 · FastAPI · SQLAlchemy 2 · Pydantic v2 · Uvicorn |
| Banco | PostgreSQL 16 (alpine) |
| Containers | Docker · Docker Compose v2 |
| Orquestração | Kubernetes · Kind |
| Proxy / Ingress | Nginx Ingress Controller |
