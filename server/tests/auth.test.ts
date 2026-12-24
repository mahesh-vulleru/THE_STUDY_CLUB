import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { ROLES } from '../src/constants/roles';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await User.deleteMany({});
});

describe('THE STUDY CLUB – Backend Foundation & Auth Tests', () => {
  it('GET /api/v1/health returns 200 and connected status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database.status).toBe('connected');
  });

  it('POST /api/v1/auth/register registers a STUDENT and hashes password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Aarav Sharma',
      email: 'aarav@studyclub.in',
      password: 'Password123!',
      institution: 'IIT Hyderabad',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe(ROLES.STUDENT);
    expect(res.body.data.accessToken).toBeDefined();

    const dbUser = await User.findOne({ email: 'aarav@studyclub.in' }).select('+password');
    expect(dbUser).not.toBeNull();
    expect(dbUser?.password).not.toBe('Password123!');
  });

  it('POST /api/v1/auth/register rejects invalid request validation', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors).toBeDefined();
  });

  it('POST /api/v1/auth/login succeeds with valid credentials and fails with invalid credentials', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Priya Nair',
      email: 'priya@studyclub.in',
      password: 'Password123!',
    });

    const badRes = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@studyclub.in',
      password: 'WrongPassword',
    });
    expect(badRes.status).toBe(401);

    const goodRes = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@studyclub.in',
      password: 'Password123!',
    });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.accessToken).toBeDefined();
  });

  it('GET /api/v1/users/me blocks unauthenticated access and allows authenticated access', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rohan Verma',
      email: 'rohan@studyclub.in',
      password: 'Password123!',
    });

    const token = reg.body.data.accessToken;
    const authRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);

    expect(authRes.status).toBe(200);
    expect(authRes.body.data.user.email).toBe('rohan@studyclub.in');
  });

  it('GET /api/v1/spaces, /memberships, /events return 200', async () => {
    const [spaces, memberships, events] = await Promise.all([
      request(app).get('/api/v1/spaces'),
      request(app).get('/api/v1/memberships'),
      request(app).get('/api/v1/events'),
    ]);

    expect(spaces.status).toBe(200);
    expect(memberships.status).toBe(200);
    expect(events.status).toBe(200);
  });
});
