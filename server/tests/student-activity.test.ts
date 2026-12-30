import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { AuditLog } from '../src/models/AuditLog';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_activity_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), AuditLog.deleteMany({})]);
});

describe('Student Dashboard – Account Activity', () => {
  it('scopes audit logs strictly to the authenticated student', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'A1', email: 'act1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'A2', email: 'act2@studyclub.in', password: 'Password123!' }),
    ]);

    await AuditLog.create({
      actor: r1.body.data.user.id,
      action: 'LOGIN',
      resource: 'AUTH',
      ipAddress: '127.0.0.1',
    });

    const a1 = await request(app)
      .get('/api/v1/student/account/activity')
      .set('Authorization', `Bearer ${r1.body.data.accessToken}`);
    expect(a1.status).toBe(200);
    expect(a1.body.data.activity.recentEvents).toHaveLength(1);

    const a2 = await request(app)
      .get('/api/v1/student/account/activity')
      .set('Authorization', `Bearer ${r2.body.data.accessToken}`);
    expect(a2.status).toBe(200);
    expect(a2.body.data.activity.recentEvents).toHaveLength(0);
  });
});
