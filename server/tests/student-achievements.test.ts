import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Review } from '../src/models/Review';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_badges_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Review.deleteMany({})]);
});

describe('Student Dashboard – Achievements & Badges', () => {
  it('computes unlocked badges from student activity', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Badge Student',
      email: 'badge@studyclub.in',
      password: 'Password123!',
    });
    const token = reg.body.data.accessToken as string;

    await Review.create({ user: reg.body.data.user.id, rating: 5, comment: 'Awesome!' });

    const res = await request(app)
      .get('/api/v1/student/achievements')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.totalCount).toBe(6);
    expect(res.body.data.unlockedCount).toBe(1);
    const rev = res.body.data.badges.find((b: { key: string }) => b.key === 'reviewer');
    expect(rev.unlocked).toBe(true);
  });
});
