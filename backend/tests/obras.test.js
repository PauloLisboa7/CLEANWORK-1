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

// These tests require a Postgres database configured and migrations applied.
// They will create temporary users and an obra; run in a test DB or ensure cleanup.

describe('Obras endpoints and permissions', () => {
  const unique = crypto.randomBytes(4).toString('hex');
  const userEmail = `user_${unique}@example.local`;
  const adminEmail = `admin_${unique}@example.local`;
  const password = 'SenhaTeste123!';
  let userToken;
  let adminToken;
  let createdObraId;

  beforeAll(async () => {
    // create normal user
    const r1 = await request(app).post('/api/register').send({ email: userEmail, password, role: 'user' });
    userToken = r1.body.token;

    // create admin user
    const r2 = await request(app).post('/api/register').send({ email: adminEmail, password, role: 'admin' });
    adminToken = r2.body.token;
  }, 20000);

  test('Non-admin cannot create obra (403)', async () => {
    const res = await request(app)
      .post('/api/obras')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ titulo: 'Tentativa Usuario', descricao: 'Nao deve permitir', bairro: 'Centro' });

    expect([401, 403]).toContain(res.statusCode);
  }, 10000);

  test('Admin can create obra', async () => {
    const res = await request(app)
      .post('/api/obras')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ titulo: 'Obra De Teste', descricao: 'Criada por admin', bairro: 'Centro', latitude: -2.53, longitude: -44.30 });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    createdObraId = res.body.id;
  }, 10000);

  test('Admin can update obra', async () => {
    const res = await request(app)
      .put(`/api/obras/${createdObraId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ titulo: 'Obra Atualizada', descricao: 'Atualizada via teste', bairro: 'Centro' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('titulo', 'Obra Atualizada');
  }, 10000);

  test('Admin can delete obra', async () => {
    const res = await request(app)
      .delete(`/api/obras/${createdObraId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
  }, 10000);

  afterAll(async () => {
    // remover usuários de teste
    try {
      await pool.query('DELETE FROM users WHERE email = $1 OR email = $2', [userEmail, adminEmail]);
    } catch (e) {
      // ignore
    }
    await pool.end();
  });
});
