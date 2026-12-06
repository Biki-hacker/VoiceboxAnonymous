import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import type { Express } from 'express';
import type { UserDocument } from '../models/User';
import type { OrganizationDocument } from '../models/Organization';

let app: Express;
let User: typeof import('../models/User').default;
let Organization: typeof import('../models/Organization').default;
let Post: typeof import('../models/Post').default;
let issueTokensForUser: typeof import('../utils/authTokens').issueTokensForUser;

const TEST_MONGO_URI = 'mongodb://localhost:27017/voicebox_security_test?replicaSet=rs0';

beforeAll(async () => {
  process.env.SKIP_SERVER_START = 'true';
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_only_jwt_secret_minimum_64_characters_long_00000000000000001';
  process.env.REFRESH_TOKEN_SECRET = 'test_only_refresh_secret_minimum_64_characters_long_0000000000002';
  process.env.ENCRYPTION_KEY = 'test_only_32_char_encryption_key';
  process.env.ENCRYPTION_SALT = 'test_only_encryption_salt_001';
  process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
  process.env.SUPABASE_KEY = 'test-local-anon-key';
  process.env.SUPABASE_ANON_KEY = 'test-local-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = '';
  process.env.FRONTEND_URL = 'http://localhost:5173';

  ({ app } = await import('../index'));
  User = (await import('../models/User')).default;
  Organization = (await import('../models/Organization')).default;
  Post = (await import('../models/Post')).default;
  ({ issueTokensForUser } = await import('../utils/authTokens'));

  await mongoose.connect(TEST_MONGO_URI);
  await Promise.all([
    User.deleteMany({}),
    Organization.deleteMany({}),
    Post.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

describe('Phase 3 security hardening integration suite', () => {
  let adminA: UserDocument;
  let adminB: UserDocument;
  let employeeA: UserDocument;
  let coAdminA: UserDocument;
  let employeeB: UserDocument;
  let orgA: OrganizationDocument;
  let orgB: OrganizationDocument;
  let tokenAdminA: string;
  let tokenAdminB: string;
  let tokenEmpA: string;
  let tokenCoAdminA: string;
  let tokenEmpB: string;

  beforeAll(async () => {
    adminA = await User.create({
      email: 'admin-a@test.local',
      password: 'Password123!',
      role: 'admin',
      verified: true,
    });
    adminB = await User.create({
      email: 'admin-b@test.local',
      password: 'Password123!',
      role: 'admin',
      verified: true,
    });

    orgA = await Organization.create({
      name: 'Alpha Security Org',
      adminId: adminA._id,
      adminEmail: adminA.email,
      employeeEmails: [
        { email: 'emp-a@test.local', normalizedEmail: 'emp-a@test.local', isVerified: true, addedAt: new Date() },
      ],
      coAdminEmails: [
        { email: 'coadmin-a@test.local', normalizedEmail: 'coadmin-a@test.local', isVerified: true, addedAt: new Date() },
      ],
    });
    orgB = await Organization.create({
      name: 'Beta Security Org',
      adminId: adminB._id,
      adminEmail: adminB.email,
      employeeEmails: [
        { email: 'emp-b@test.local', normalizedEmail: 'emp-b@test.local', isVerified: true, addedAt: new Date() },
      ],
      coAdminEmails: [],
    });

    adminA.organizationId = orgA._id;
    await adminA.save();
    adminB.organizationId = orgB._id;
    await adminB.save();

    employeeA = await User.create({
      email: 'emp-a@test.local',
      password: 'Password123!',
      role: 'employee',
      organizationId: orgA._id,
      verified: true,
    });
    coAdminA = await User.create({
      email: 'coadmin-a@test.local',
      password: 'Password123!',
      role: 'employee',
      organizationId: orgA._id,
      verified: true,
    });
    employeeB = await User.create({
      email: 'emp-b@test.local',
      password: 'Password123!',
      role: 'employee',
      organizationId: orgB._id,
      verified: true,
    });

    ({ accessToken: tokenAdminA } = await issueTokensForUser(adminA));
    ({ accessToken: tokenAdminB } = await issueTokensForUser(adminB));
    ({ accessToken: tokenEmpA } = await issueTokensForUser(employeeA));
    ({ accessToken: tokenCoAdminA } = await issueTokensForUser(coAdminA));
    ({ accessToken: tokenEmpB } = await issueTokensForUser(employeeB));
  });

  it('sets Helmet security headers and strips x-powered-by', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('blocks unauthenticated registration escalation, verify takeover, and NoSQL operator injection', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      email: 'attacker@evil.local',
      password: 'Password123!',
      role: 'admin',
    });
    expect(regRes.status).toBe(401);

    const verifyUnauth = await request(app).post('/api/auth/verify').send({
      email: adminA.email,
      organizationId: orgA._id.toString(),
    });
    expect(verifyUnauth.status).toBe(401);

    const verifyOther = await request(app)
      .post('/api/auth/verify')
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({ email: adminA.email, organizationId: orgA._id.toString() });
    expect(verifyOther.status).toBe(403);

    const statusUnauth = await request(app).get(`/api/auth/verify-status?email=${adminA.email}`);
    expect(statusUnauth.status).toBe(401);

    const verifyEmailUnauth = await request(app).post('/api/auth/verify-email').send({
      email: 'emp-a@test.local',
      organizationId: orgA._id.toString(),
    });
    expect(verifyEmailUnauth.status).toBe(401);

    const nosqlLogin = await request(app).post('/api/auth/login').send({
      email: { $ne: null },
      supabaseToken: 'fake-token',
    });
    expect(nosqlLogin.status).toBe(400);
  });

  it('rotates refresh tokens statefully, rejects token reuse, and revokes on logout', async () => {
    const tempUser = await User.create({
      email: 'refresh-test@test.local',
      password: 'Password123!',
      role: 'employee',
      organizationId: orgA._id,
      verified: true,
    });

    const { refreshToken: firstRefresh } = await issueTokensForUser(tempUser);

    const rotateRes = await request(app)
      .post('/api/auth/refresh-token')
      .set('Cookie', [`refreshToken=${firstRefresh}`]);
    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.token).toBeTruthy();

    const replayRes = await request(app)
      .post('/api/auth/refresh-token')
      .set('Cookie', [`refreshToken=${firstRefresh}`]);
    expect(replayRes.status).toBe(401);

    const { refreshToken: secondRefresh } = await issueTokensForUser(tempUser);
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`refreshToken=${secondRefresh}`]);
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await request(app)
      .post('/api/auth/refresh-token')
      .set('Cookie', [`refreshToken=${secondRefresh}`]);
    expect(afterLogoutRes.status).toBe(401);
  });

  it('locks down organization search, member emails, and adminId mass assignment', async () => {
    const unauthSearch = await request(app).get('/api/organizations/search?query=Alpha');
    expect(unauthSearch.status).toBe(401);

    const authSearch = await request(app)
      .get('/api/organizations/search?query=Alpha')
      .set('Authorization', `Bearer ${tokenEmpB}`);
    expect(authSearch.status).toBe(200);
    expect(authSearch.body.name).toBe('Alpha Security Org');
    expect(authSearch.body.employeeEmails).toBeUndefined();
    expect(authSearch.body.coAdminEmails).toBeUndefined();
    expect(authSearch.body.adminEmail).toBeUndefined();

    const tamperRes = await request(app)
      .patch(`/api/organizations/${orgA._id}`)
      .set('Authorization', `Bearer ${tokenAdminA}`)
      .send({ adminId: adminB._id.toString(), name: 'Alpha Security Org' });
    expect(tamperRes.status).toBe(200);
    const reloadedOrgA = await Organization.findById(orgA._id).lean();
    expect(reloadedOrgA?.adminId.toString()).toBe(adminA._id.toString());
  });

  it('enforces cross-tenant RBAC, co-admin delegation, AES-256-GCM encryption on editPost, and zero PII leaks', async () => {
    const createRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({
        orgId: orgA._id.toString(),
        postType: 'complaint',
        content: 'Confidential compliance issue',
        isAnonymous: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.content).toBe('Confidential compliance issue');
    expect(createRes.body.isAuthor).toBe(true);
    const postId = String(createRes.body._id);

    const crossPost = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({
        orgId: orgB._id.toString(),
        postType: 'feedback',
        content: 'Cross-tenant attempt',
      });
    expect(crossPost.status).toBe(403);

    const editRes = await request(app)
      .put(`/api/posts/${postId}`)
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({ content: 'Updated confidential compliance issue' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.content).toBe('Updated confidential compliance issue');

    const rawDoc = await mongoose.connection.db
      ?.collection('posts')
      .findOne({ _id: new mongoose.Types.ObjectId(postId) });
    expect(rawDoc?.content?.isEncrypted).toBe(true);
    expect(rawDoc?.content?.version).toBe('2.0.0');
    expect(rawDoc?.content?.tag).toBeTruthy();

    const commentRes = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({ text: 'Anonymous follow-up comment' });
    expect(commentRes.status).toBe(200);
    expect(commentRes.body.comment.author?.email).toBeUndefined();
    expect(commentRes.body.comment.author?.name).toBeUndefined();

    const adminFeed = await request(app)
      .get(`/api/posts/org/${orgA._id}`)
      .set('Authorization', `Bearer ${tokenAdminA}`);
    expect(adminFeed.status).toBe(200);
    expect(adminFeed.body[0].isAuthor).toBe(false);
    expect(adminFeed.body[0].author).toBeNull();
    expect(adminFeed.body[0].comments[0].isAuthor).toBe(false);
    expect(adminFeed.body[0].comments[0].author).toBeNull();

    const crossRead = await request(app)
      .get(`/api/posts/org/${orgA._id}`)
      .set('Authorization', `Bearer ${tokenEmpB}`);
    expect(crossRead.status).toBe(403);

    const crossDelete = await request(app)
      .delete(`/api/posts/${postId}`)
      .set('Authorization', `Bearer ${tokenAdminB}`);
    expect(crossDelete.status).toBe(403);

    const empPin = await request(app)
      .post(`/api/posts/${postId}/pin`)
      .set('Authorization', `Bearer ${tokenEmpA}`);
    expect(empPin.status).toBe(403);

    const coAdminPin = await request(app)
      .post(`/api/posts/${postId}/pin`)
      .set('Authorization', `Bearer ${tokenCoAdminA}`);
    expect(coAdminPin.status).toBe(200);
    expect(coAdminPin.body.post.isPinned).toBe(true);

    const pollRes = await request(app)
      .post('/api/posts/polls')
      .set('Authorization', `Bearer ${tokenCoAdminA}`)
      .send({
        orgId: orgA._id.toString(),
        pollQuestion: 'Should we run weekly security reviews?',
        pollOptions: ['Yes', 'No'],
      });
    expect(pollRes.status).toBe(201);
    const pollId = String(pollRes.body._id);
    const optionId = String(pollRes.body.pollOptions[0]._id);

    const crossStop = await request(app)
      .post(`/api/posts/polls/${pollId}/stop`)
      .set('Authorization', `Bearer ${tokenAdminB}`);
    expect(crossStop.status).toBe(403);

    const voteRes = await request(app)
      .post(`/api/posts/polls/${pollId}/vote`)
      .set('Authorization', `Bearer ${tokenEmpA}`)
      .send({ optionId });
    expect(voteRes.status).toBe(200);
    expect(voteRes.body.hasVoted).toBe(true);
    expect(voteRes.body.pollVotes).toEqual([]);
  });
});
