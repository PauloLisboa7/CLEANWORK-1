const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
require('dotenv').config();
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const xss = require('xss-clean');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
// Segurança básica
app.use(helmet());
app.use(xss());
// Rate limiter (aplica globalmente)
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120, // limit each IP to 120 requests per windowMs
});
app.use(limiter);

// Configuração do banco de dados
// Suporta DATABASE_URL (por exemplo Supabase) ou variáveis individuais
let poolConfig;
if (process.env.DATABASE_URL) {
  poolConfig = {
    connectionString: process.env.DATABASE_URL,
    // Supabase e outros serviços gerenciados geralmente exigem SSL
    ssl: {
      rejectUnauthorized: false,
    },
  };
} else {
  poolConfig = {
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
  };
}
const pool = new Pool(poolConfig);

// Teste de conexão com o banco
pool.on('connect', () => {
  console.log('Conectado ao banco de dados PostgreSQL');
});

// Middleware para verificar JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token não fornecido' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token inválido' });
    req.user = user;
    next();
  });
};

// Middleware para verificar se é admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acesso negado: apenas administradores' });
  }
  next();
};

// Rotas de autenticação
const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  role: Joi.string().valid('user', 'admin').optional(),
});

app.post('/api/register', async (req, res) => {
  const { error, value } = registerSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { email, password, role } = value;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (email, password, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email, hashedPassword, role || 'user']
    );
    const user = result.rows[0];
    // Gerar token JWT ao registrar
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.status(201).json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao registrar usuário' });
  }
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

app.post('/api/login', async (req, res) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { email, password } = value;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Usuário não encontrado' });
    }
    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ error: 'Senha incorreta' });
    }
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

// Rotas
app.get('/api/obras', async (req, res) => {
  try {
    // Suporta paginação e filtros via query params
    const { page = 1, limit = 20, bairro, status, search } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * pageSize;

    const where = [];
    const params = [];
    if (bairro) {
      params.push(bairro);
      where.push(`bairro = $${params.length}`);
    }
    if (status) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(titulo ILIKE $${params.length} OR descricao ILIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    // total count
    const countRes = await pool.query(`SELECT COUNT(*) as total FROM obras ${whereSql}`, params);
    const total = parseInt(countRes.rows[0].total, 10);

    // data
    const dataParams = params.concat([pageSize, offset]);
    const dataQuery = `SELECT * FROM obras ${whereSql} ORDER BY created_at DESC LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`; // last two params
    const result = await pool.query(dataQuery, dataParams);
    res.json({ items: result.rows, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao buscar obras' });
  }
});

// Criar nova obra (apenas administradores)
const obraSchema = Joi.object({
  titulo: Joi.string().required(),
  descricao: Joi.string().allow('', null),
  bairro: Joi.string().allow('', null),
  latitude: Joi.number().optional().allow(null),
  longitude: Joi.number().optional().allow(null),
  status: Joi.string().optional().valid('planejada', 'andamento', 'concluida'),
});

app.post('/api/obras', authenticateToken, requireAdmin, async (req, res) => {
  const { error, value } = obraSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { titulo, descricao, bairro, latitude, longitude, status } = value;
  try {
    const result = await pool.query(
      'INSERT INTO obras (titulo, descricao, bairro, latitude, longitude, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [titulo, descricao, bairro, latitude, longitude, status || 'planejada']
    );
    // Emitir evento real-time (se socket estiver inicializado)
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('obrasUpdated', { action: 'created', obra: result.rows[0] });
    }
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar obra' });
  }
});

// Atualizar obra (apenas administradores)
app.put('/api/obras/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { error, value } = obraSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { titulo, descricao, bairro, latitude, longitude, status } = value;
  try {
    const result = await pool.query(
      'UPDATE obras SET titulo = $1, descricao = $2, bairro = $3, latitude = $4, longitude = $5, status = $6 WHERE id = $7 RETURNING *',
      [titulo, descricao, bairro, latitude, longitude, status, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Obra não encontrada' });
    }
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('obrasUpdated', { action: 'updated', obra: result.rows[0] });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar obra' });
  }
});

// Remover obra (apenas administradores)
app.delete('/api/obras/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM obras WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Obra não encontrada' });
    }
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('obrasUpdated', { action: 'deleted', obraId: id });
    }
    res.json({ message: 'Obra removida com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover obra' });
  }
});

app.get('/api/demandas', async (req, res) => {
  try {
    // Suporta paginação, filtros e pesquisa
    const { page = 1, limit = 20, bairro, status, search } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * pageSize;

    const where = [];
    const params = [];
    if (bairro) {
      params.push(bairro);
      where.push(`bairro = $${params.length}`);
    }
    if (status) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(titulo ILIKE $${params.length} OR descricao ILIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) as total FROM demandas ${whereSql}`, params);
    const total = parseInt(countRes.rows[0].total, 10);

    const dataParams = params.concat([pageSize, offset]);
    const dataQuery = `SELECT * FROM demandas ${whereSql} ORDER BY created_at DESC LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`;
    const result = await pool.query(dataQuery, dataParams);
    res.json({ items: result.rows, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao buscar demandas' });
  }
});

const demandaSchema = Joi.object({
  titulo: Joi.string().required(),
  descricao: Joi.string().allow('', null),
  bairro: Joi.string().allow('', null),
  latitude: Joi.number().optional().allow(null),
  longitude: Joi.number().optional().allow(null),
});

app.post('/api/demandas', authenticateToken, async (req, res) => {
  const { error, value } = demandaSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { titulo, descricao, bairro, latitude, longitude } = value;
  const usuario_id = req.user.id;
  try {
    const result = await pool.query(
      'INSERT INTO demandas (titulo, descricao, bairro, latitude, longitude, usuario_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [titulo, descricao, bairro, latitude, longitude, usuario_id]
    );
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('demandasUpdated', { action: 'created', demanda: result.rows[0] });
    }
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar demanda' });
  }
});

// Atualizar demanda: apenas administradores podem alterar/gerenciar demandas
const demandaUpdateSchema = Joi.object({
  titulo: Joi.string().required(),
  descricao: Joi.string().allow('', null),
  bairro: Joi.string().allow('', null),
  latitude: Joi.number().optional().allow(null),
  longitude: Joi.number().optional().allow(null),
  status: Joi.string().valid('aberta', 'fechada').optional(),
});

app.put('/api/demandas/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { error, value } = demandaUpdateSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const { titulo, descricao, bairro, latitude, longitude, status } = value;
  try {
    const result = await pool.query(
      'UPDATE demandas SET titulo = $1, descricao = $2, bairro = $3, latitude = $4, longitude = $5, status = $6 WHERE id = $7 RETURNING *',
      [titulo, descricao, bairro, latitude, longitude, status, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Demanda não encontrada' });
    }
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('demandasUpdated', { action: 'updated', demanda: result.rows[0] });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar demanda' });
  }
});

app.delete('/api/demandas/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;
  try {
    // Check if the demanda belongs to the user or if user is admin
    const checkResult = await pool.query('SELECT usuario_id FROM demandas WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Demanda não encontrada' });
    }
    if (checkResult.rows[0].usuario_id !== userId && userRole !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado: você só pode excluir suas próprias demandas' });
    }
    const result = await pool.query('DELETE FROM demandas WHERE id = $1 RETURNING *', [id]);
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('demandasUpdated', { action: 'deleted', demandaId: id });
    }
    res.json({ message: 'Demanda removida com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover demanda' });
  }
});

// Rota para remover localização de uma demanda
// Remover localização: apenas o dono da demanda ou administrador
app.patch('/api/demandas/:id/remover-localizacao', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;
  try {
    // Verificar propriedade ou admin
    const checkResult = await pool.query('SELECT usuario_id FROM demandas WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Demanda não encontrada' });
    }
    if (checkResult.rows[0].usuario_id !== userId && userRole !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado: apenas o dono ou administrador pode remover a localização' });
    }

    const result = await pool.query(
      'UPDATE demandas SET latitude = NULL, longitude = NULL WHERE id = $1 RETURNING *',
      [id]
    );
    if (req.app && req.app.locals && req.app.locals.io) {
      req.app.locals.io.emit('demandasUpdated', { action: 'location_removed', demanda: result.rows[0] });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao remover localização' });
  }
});

// Export app for testing (supertest)
module.exports = app;
