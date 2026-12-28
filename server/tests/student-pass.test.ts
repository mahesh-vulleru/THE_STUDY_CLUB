import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_pass_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await User.deleteMany({});
});

describe('Student Dashboard – Digital Pass', () => {
  it('blocks unauthenticated access and returns HMAC-signed pass for student', async () => {
    const unauth = await request(app).get('/api/v1/student/pass');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Pass Student',
      email: 'pass@studyclub.in',
      password: 'Password123!',
    });

    const res = await request(app)
      .get('/api/v1/student/pass')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pass.passCode).toMatch(/^TSC-PASS-/);
    expect(res.body.data.pass.signature).toHaveLength(24);
    expect(res.body.data.pass.signedToken).toContain(res.body.data.pass.signature);
  });
});
