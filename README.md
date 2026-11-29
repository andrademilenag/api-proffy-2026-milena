# Proffy API

API do **Proffy**, uma plataforma para conectar alunos e professores. O projeto inclui cadastro de usuários, login com JWT, rotas protegidas por autenticação, persistência em PostgreSQL e documentação interativa da API.

## Tecnologias

- Node.js e TypeScript
- Fastify
- PostgreSQL
- Drizzle ORM e Drizzle Kit
- Zod
- Docker Compose
- Argon2 (hash de senhas)
- JSON Web Token (`jsonwebtoken`)
- `@fastify/cookie`

## Pré-requisitos

- [Node.js](https://nodejs.org/) (versão LTS recomendada)
- npm
- [Docker](https://www.docker.com/) e Docker Compose

## Como executar localmente

1. Clone o repositório e entre na pasta do backend.

   ```bash
   git clone https://github.com/andrademilenag/api-proffy-2026-milena.git
   cd api-proffy-2026-milena
   ```

2. Instale as dependências.

   ```bash
   npm install
   ```

3. Crie seu arquivo de variáveis de ambiente a partir do exemplo.

   **PowerShell:**

   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS/Linux:**

   ```bash
   cp .env.example .env
   ```

4. Inicie o PostgreSQL com Docker.

   ```bash
   docker compose up -d
   ```

5. Aplique as migrações no banco de dados.

   ```bash
   npm run db:migrate
   ```

6. Inicie a API em modo de desenvolvimento.

   ```bash
   npm run dev
   ```

A aplicação ficará disponível em `http://localhost:3333` e reiniciará automaticamente quando os arquivos TypeScript forem alterados.

## Variáveis de ambiente

Configure o arquivo `.env` com os valores necessários:

```env
COOKIE_SECRET="uma-chave-secreta-para-cookies"
DATABASE_URL="postgres://postgres:postgres@localhost:5432/proffy_database"
NODE_ENV="development"
JWT_TOKEN="uma-chave-secreta-para-tokens"
```

O `DATABASE_URL` acima corresponde ao banco criado pelo `docker-compose.yml`. Em ambientes compartilhados ou de produção, use segredos fortes e não versione o arquivo `.env`.

## Documentação da API

Com o servidor em execução, a documentação interativa OpenAPI pode ser acessada em:

```text
http://localhost:3333/docs
```

## Rotas

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| `POST` | `/users` | Pública | Cria um usuário |
| `POST` | `/sessions` | Pública | Login: devolve o token JWT |
| `POST` | `/classes` | **Protegida** | Cria uma aula associada ao usuário autenticado |

### `POST /users` (pública)

```json
{
  "name": "Milena Teste",
  "email": "milena@teste.com",
  "password": "123456",
  "whatsapp": "11999999999"
}
```

Resposta (`201 Created`): `{ "userId": "uuid-do-usuario" }`. As senhas são armazenadas com hash usando Argon2.

### `POST /sessions` (pública)

Header opcional `x-platform`, que define como o token é entregue:

- `web`: o token vai em um **cookie `httpOnly`** (o JavaScript da página não consegue lê-lo).
- `mobile` (padrão): o token vai no **corpo da resposta**.

```json
{ "email": "milena@teste.com", "password": "123456" }
```

Resposta (`200 OK`, plataforma `mobile`): `{ "token": "eyJhbGciOi..." }`

Credenciais inválidas retornam `400` com uma mensagem genérica, sem indicar se o e-mail ou a senha estava errado. O token expira em 7 dias.

### `POST /classes` (protegida)

Exige um token válido, enviado no cookie `token` (web) ou no header `Authorization` (mobile). O cookie tem prioridade.

```json
{
  "subject": "Matemática",
  "cost": 50,
  "schedule": [
    { "weekDay": 1, "from": 480, "to": 600 }
  ]
}
```

Resposta (`201 Created`): `{ "classId": "uuid-da-aula" }`. A aula é gravada com `userId` igual ao `sub` do token.

## Autenticação

A autenticação segue o conceito de segurança em camadas:

1. **Validação de schema (Zod):** rejeita dados mal formados antes de qualquer lógica.
2. **Hook `checkRequestJWT`:** em `src/routes/hooks/check-request-jwt.ts`, aplicado com `preHandler: [checkRequestJWT]`. Lê o token (`request.cookies.token ?? request.headers.authorization`), valida com `jwt.verify` e guarda o payload em `request.user`. Qualquer falha (token ausente, inválido, expirado ou malformado) responde **`401` com corpo vazio**, sem revelar o motivo. Em caso de sucesso o hook não envia resposta, e o Fastify segue para o handler.
3. **Função utilitária:** `src/utils/get-authenticated-user-from-request.ts` devolve `{ sub, role }` com tipagem garantida e lança erro se `request.user` não existir.
4. **Handler da rota:** usa `user.sub` para associar a aula ao usuário autenticado.

A tipagem de `request.user` é feita por declaration merging em `src/@types/fastify.d.ts`. O campo é opcional, pois rotas públicas não passam pelo hook.

## Exemplos de requisição

Os exemplos abaixo podem ser reproduzidos em `http://localhost:3333/docs`. No botão **Authorize**, cole **apenas o token** (sem aspas, sem chaves e sem a palavra `Bearer`).

**Com token (`201`):**

```http
POST /classes HTTP/1.1
Host: localhost:3333
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...

{ "subject": "Matemática", "cost": 50, "schedule": [{ "weekDay": 1, "from": 480, "to": 600 }] }
```

**Sem token (`401`, corpo vazio):**

```http
POST /classes HTTP/1.1
Host: localhost:3333
Content-Type: application/json

{ "subject": "Matemática", "cost": 50 }
```

## Testes realizados

Todos os testes foram feitos em `http://localhost:3333/docs`.

### 1. `POST /sessions` com credenciais válidas → 200 e token

![Login com sucesso](docs/01-login-200.png)

### 2. `POST /classes` com token válido → 201

![Aula criada com token válido](docs/02-classes-201.png)

A aula foi associada ao usuário do token: o `user_id` da tabela `classes` é igual ao `id` do usuário na tabela `users`.

![user_id da aula igual ao id do usuário](docs/05-banco-user-id.png)

### 3. `POST /classes` sem token → 401, corpo vazio

![Sem token](docs/03-classes-sem-token-401.png)

O handler não é executado: nenhum `insert` aparece nos logs.

### 4. `POST /classes` com token inválido → 401

![Token inválido](docs/04-classes-token-invalido-401.png)

## Scripts úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia a API em desenvolvimento, com recarregamento automático. |
| `npm run db:generate` | Gera migrações Drizzle a partir do schema. |
| `npm run db:migrate` | Executa as migrações pendentes no banco. |
| `npm run db:studio` | Abre o Drizzle Studio para inspecionar o banco. |

## Banco de dados

O schema atual contempla usuários, aulas, horários de aulas e conexões entre usuários. As definições estão em `src/database/schema.ts`, e as migrações geradas ficam na pasta `drizzle/`.
