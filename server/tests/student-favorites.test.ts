import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Space } from '../src/models/Space';
import { Seat } from '../src/models/Seat';
import { FavoriteSeat } from '../src/modules/student/favoriteSeat.model';
import { SPACE_CATEGORIES } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_favorites_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Space.deleteMany({}),
    Seat.deleteMany({}),
    FavoriteSeat.deleteMany({}),
  ]);
});

describe('Student Dashboard – Favorite Seats', () => {
  it('saves and removes favorite seats scoped strictly per student', async () => {
    const [rA, rB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Fav A',
        email: 'fa@studyclub.in',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Fav B',
        email: 'fb@studyclub.in',
        password: 'Password123!',
      }),
    ]);
    const tA = rA.body.data.accessToken as string;
    const tB = rB.body.data.accessToken as string;

    const space = await Space.create({
      name: 'Quiet Deck',
      slug: 'quiet-deck',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet',
      capacity: 10,
    });
    const seat = await Seat.create({ space: space._id, seatCode: 'Q1' });

    const add = await request(app)
      .post(`/api/v1/student/favorites/seats/${seat._id}`)
      .set('Authorization', `Bearer ${tA}`);
    expect(add.status).toBe(201);

    const listB = await request(app)
      .get('/api/v1/student/favorites/seats')
      .set('Authorization', `Bearer ${tB}`);
    expect(listB.body.data.favorites).toHaveLength(0);

    const del = await request(app)
      .delete(`/api/v1/student/favorites/seats/${seat._id}`)
      .set('Authorization', `Bearer ${tA}`);
    expect(del.status).toBe(200);

    const listA = await request(app)
      .get('/api/v1/student/favorites/seats')
      .set('Authorization', `Bearer ${tA}`);
    expect(listA.body.data.favorites).toHaveLength(0);
  });
});
