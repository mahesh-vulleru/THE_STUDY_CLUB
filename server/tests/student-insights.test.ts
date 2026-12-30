import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Space } from '../src/models/Space';
import { Booking } from '../src/models/Booking';
import { BOOKING_STATUS, SPACE_CATEGORIES } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_insights_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Space.deleteMany({}), Booking.deleteMany({})]);
});

describe('Student Dashboard – Study Streak & Insights', () => {
  it('computes streak, hours and weekly series for student', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Streak Student',
      email: 'streak@studyclub.in',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.accessToken as string;

    const space = await Space.create({
      name: 'Insight Hall',
      slug: 'insight-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Focus',
      capacity: 10,
    });

    const today = new Date();
    today.setHours(9, 0, 0, 0);
    const yesterday = new Date(today.getTime() - 86400000);

    await Booking.create([
      { user: userId, space: space._id, startTime: yesterday, endTime: new Date(yesterday.getTime() + 7200000), status: BOOKING_STATUS.COMPLETED },
      { user: userId, space: space._id, startTime: today, endTime: new Date(today.getTime() + 10800000), status: BOOKING_STATUS.COMPLETED },
    ]);

    const res = await request(app)
      .get('/api/v1/student/insights')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.insights.currentStreak).toBe(2);
    expect(res.body.data.insights.hoursLast30d).toBe(5);
    expect(res.body.data.insights.weeklySeries).toHaveLength(7);
  });
});
