const request = require('supertest');
const app = require('../app');
const crypto = require('crypto');
const { Pool } = require('pg');
require('dotenv').config();

// Pool para limpeza de dados de teste
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASS,
  port: process.env.DB_PORT,
});

describe('Auth endpoints', () => {
  const unique = crypto.randomBytes(4).toString('hex');
  const email = `test_${unique}@example.local`;
  const password = 'SenhaTeste123!';
  let token;

  test('POST /api/register should create user and return token and user', async () => {
    const res = await request(app)
      .post('/api/register')
      .send({ email, password, role: 'user' })
      .set('Accept', 'application/json');

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toHaveProperty('email', email);

    token = res.body.token;
  }, 10000);

  test('POST /api/login should authenticate and return token', async () => {
    const res = await request(app)
      .post('/api/login')
      .send({ email, password })
      .set('Accept', 'application/json');

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toHaveProperty('email', email);
  }, 10000);

  afterAll(async () => {
    // remover usuário criado nos testes
    try {
      await pool.query('DELETE FROM users WHERE email = $1', [email]);
    } catch (e) {
      // ignore
    }
    await pool.end();
  });
});
