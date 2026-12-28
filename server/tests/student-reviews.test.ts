import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Review } from '../src/models/Review';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_reviews_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Review.deleteMany({})]);
});

describe('Student Dashboard – Reviews & Feedback', () => {
  it('forces isApproved=false and restricts deletion to owner', async () => {
    const [rA, rB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'RA', email: 'ra@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'RB', email: 'rb@studyclub.in', password: 'Password123!' }),
    ]);
    const tA = rA.body.data.accessToken as string;
    const tB = rB.body.data.accessToken as string;

    const create = await request(app)
      .post('/api/v1/student/reviews')
      .set('Authorization', `Bearer ${tA}`)
      .send({ rating: 5, comment: 'Great quiet desks!', isApproved: true });

    expect(create.status).toBe(201);
    expect(create.body.data.review.isApproved).toBe(false);

    const attack = await request(app)
      .delete(`/api/v1/student/reviews/${create.body.data.review.id}`)
      .set('Authorization', `Bearer ${tB}`);
    expect(attack.status).toBe(404);

    const del = await request(app)
      .delete(`/api/v1/student/reviews/${create.body.data.review.id}`)
      .set('Authorization', `Bearer ${tA}`);
    expect(del.status).toBe(200);
  });
});
