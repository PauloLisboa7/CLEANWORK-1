-- Migração inicial para CleanWork
-- Cria tabelas mínimas: users, obras, demandas
-- Use: psql -h <HOST> -U <USER> -d <DB_NAME> -f backend/migrations/init.sql

-- Habilitar extension se necessário (opcional)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS obras (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  descricao TEXT,
  bairro VARCHAR(255),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status VARCHAR(50) DEFAULT 'planejada',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS demandas (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  descricao TEXT,
  bairro VARCHAR(255),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status VARCHAR(50) DEFAULT 'aberta',
  usuario_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Observação: inserir usuário admin via endpoint /api/register com { role: 'admin' } é a opção mais simples.
-- Exemplo via curl (substitua credenciais):
-- curl -X POST http://localhost:5000/api/register -H "Content-Type: application/json" -d '{"email":"admin@cleanwork.local","password":"sua_senha_segura","role":"admin"}'
