import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

let app: Express;

beforeAll(async () => {
  process.env.SKIP_SERVER_START = 'true';
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_only_jwt_secret_minimum_64_characters_long_00000000000000001';
  process.env.REFRESH_TOKEN_SECRET = 'test_only_refresh_secret_minimum_64_characters_long_0000000000002';
  process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
  process.env.SUPABASE_KEY = 'test-local-anon-key';
  process.env.SUPABASE_ANON_KEY = 'test-local-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-local-service-role-key';
  process.env.FRONTEND_URL = 'http://localhost:5173';

  ({ app } = await import('../index'));
});

describe('VoiceBox backend baseline smoke tests', () => {
  it('GET /health returns 200 and security headers', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  it('GET /api/health returns 200 operational payload', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toContain('Voicebox API');
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);

    const postsRes = await request(app).get('/api/posts/org/507f1f77bcf86cd799439011');
    expect(postsRes.status).toBe(401);
  });

  it('validates required fields and email format on POST /api/contact', async () => {
    const missingRes = await request(app).post('/api/contact').send({ name: 'Test' });
    expect(missingRes.status).toBe(400);

    const invalidEmailRes = await request(app).post('/api/contact').send({
      name: 'Test User',
      email: 'not-an-email',
      message: 'Hello',
    });
    expect(invalidEmailRes.status).toBe(400);
  });
});
