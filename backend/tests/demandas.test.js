const request = require('supertest');
const app = require('../app');
const crypto = require('crypto');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASS,
  port: process.env.DB_PORT,
});

describe('Demandas endpoints', () => {
  const unique = crypto.randomBytes(4).toString('hex');
  const email = `demanda_${unique}@example.local`;
  const password = 'SenhaTeste123!';
  let token;
  let createdId;

  beforeAll(async () => {
    const r = await request(app).post('/api/register').send({ email, password, role: 'user' });
    token = r.body.token;
  }, 20000);

  test('POST /api/demandas should create demanda for authenticated user', async () => {
    const res = await request(app)
      .post('/api/demandas')
      .set('Authorization', `Bearer ${token}`)
      .send({ titulo: 'Demanda de teste', descricao: 'Descrição', bairro: 'Centro', latitude: -2.53, longitude: -44.3 });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    createdId = res.body.id;
  }, 10000);

  test('GET /api/demandas contains created demanda', async () => {
    const res = await request(app).get('/api/demandas');
    expect(res.statusCode).toBe(200);
    const found = res.body.find((d) => d.id === createdId);
    expect(found).toBeTruthy();
  }, 10000);

  afterAll(async () => {
    try {
      if (createdId) await pool.query('DELETE FROM demandas WHERE id = $1', [createdId]);
      await pool.query('DELETE FROM users WHERE email = $1', [email]);
    } catch (e) {
      // ignore
    } finally {
      await pool.end();
    }
  });
 });
