# 🌆 CleanWork

Aplicativo web para transparência e participação comunitária em São Luís — visualize obras públicas no mapa, submeta demandas e acompanhe informações relevantes.

---

## 🔎 Visão geral

O projeto tem duas partes principais:


Funcionalidades principais:



## ⚙️ Pré-requisitos



## 🛠️ Configuração do backend (Supabase)

Este projeto usa PostgreSQL — se você estiver usando o Supabase (hosted Postgres), o mais simples é apontar o backend para o connection string do Supabase.

1. Crie um arquivo `.env` dentro de `backend/` com uma das opções:

Opção A — usar connection string do Supabase (recomendada):

```env
DATABASE_URL=postgresql://<DB_USER>:<DB_PASS>@<DB_HOST>:5432/<DB_NAME>
JWT_SECRET=<uma_chave_secreta>
PORT=5000
```

Opção B — usar variáveis individuais:

```env
DB_USER=<seu_usuario>
DB_HOST=<host_do_db>
DB_NAME=<seu_db>
DB_PASS=<sua_senha>
DB_PORT=5432
JWT_SECRET=<uma_chave_secreta>
PORT=5000
```

2. Instale dependências e inicie o servidor (PowerShell):

```powershell
cd backend
npm install
npm run dev    # usa nodemon; ou npm start
```

3. Aplique a migração SQL para criar as tabelas (na pasta `backend/migrations/init.sql`). Use o cliente SQL do Supabase ou o psql com a connection string.

No painel do Supabase: abra SQL Editor -> cole o conteúdo de `backend/migrations/init.sql` e execute.

4. Crie um usuário administrador (opção segura): use o endpoint de registro do backend e defina role="admin". Exemplo (substitua <URL_BACKEND>):

```powershell
curl -X POST <URL_BACKEND>/api/register -H "Content-Type: application/json" -d '{"email":"admin@cleanwork.local","password":"senhaSegura123","role":"admin"}'
```

5. Inicie o frontend:

```powershell
cd frontend
npm install
npm run dev
```

Observações importantes:
- Ao usar Supabase, prefira usar uma conexão dedicada para testes (projeto Supabase separado) para não poluir dados de produção.
- `DATABASE_URL` com SSL é suportado; o backend define `ssl: { rejectUnauthorized: false }` quando `DATABASE_URL` estiver presente.
- A API espera JWT em Authorization: Bearer <token> para rotas protegidas.

## 🧪 Testes automatizados

Os testes backend usam Jest + Supertest e fazem chamadas reais ao servidor (via `app`). Recomenda-se rodar contra um banco de testes.

Para rodar os testes:

```powershell
cd backend
npm install
npm test
```

Os testes criam usuários temporários e removem esses usuários ao final (teardown). Se quiser isolar mais, crie um banco de teste e aponte o `.env` para ele.

## 🐳 Docker (opcional)

Incluí um `Dockerfile` para o backend e um `docker-compose.yml` básico que sobe um Postgres e o backend:

```powershell
# Inicia Postgres + backend (variáveis e credenciais definidas no compose)
docker compose up --build
```

Observações:
- O compose não inclui o frontend (recomendado rodar localmente durante desenvolvimento). Se quiser, eu posso adicionar serviço para o frontend também.

---
## 🎨 Configuração do frontend

1. Instale as dependências:

```bash
cd frontend
npm install
```

2. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

3. Abra [http://localhost:5173](http://localhost:5173) no navegador.


## 📊 Estrutura do projeto

```
CleanWork/
├── backend/
│   ├── app.js
│   ├── package.json
│   └── .env
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MapComponent.jsx
│   │   │   ├── DemandasList.jsx
│   │   │   └── DemandaForm.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## 🚀 Funcionalidades

- **Mapa Interativo**: Visualize obras públicas e demandas no mapa usando Leaflet.
- **Criação de Demandas**: Formulário para submeter novas demandas comunitárias com localização opcional.
- **Listagem de Demandas**: Veja todas as demandas existentes com opções para remover localização.
- **Tema Dinâmico**: Alternância entre modo claro e escuro, com persistência no localStorage.

---

## 📝 API Endpoints

### Demandas
- `GET /api/demandas` - Lista todas as demandas
- `POST /api/demandas` - Cria uma nova demanda
- `PUT /api/demandas/:id` - Atualiza uma demanda
- `DELETE /api/demandas/:id` - Remove uma demanda
- `PATCH /api/demandas/:id/remover-localizacao` - Remove a localização de uma demanda

### Obras
- `GET /api/obras` - Lista todas as obras públicas

---

## 🛠️ Tecnologias Utilizadas

- **Backend**: Node.js, Express, PostgreSQL
- **Frontend**: React, Vite, Material-UI, Leaflet
- **Mapa**: OpenStreetMap via Leaflet

---

## 🤝 Contribuição

Contribuições são bem-vindas! Sinta-se à vontade para abrir issues e pull requests.

---

## 📄 Licença

Este projeto está sob a licença MIT.
