import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Membership } from '../src/models/Membership';
import { Subscription } from '../src/models/Subscription';
import { Space } from '../src/models/Space';
import { Seat } from '../src/models/Seat';
import { Booking } from '../src/models/Booking';
import { MEMBERSHIP_STATUS, SPACE_CATEGORIES, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_extend_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Membership.deleteMany({}), Subscription.deleteMany({}), Space.deleteMany({}), Seat.deleteMany({}), Booking.deleteMany({})]);
});

describe('Student Dashboard – Extend Booking', () => {
  it('extends booking endTime when free and rejects overlap', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'X1', email: 'x1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'X2', email: 'x2@studyclub.in', password: 'Password123!' }),
    ]);
    const s1 = { id: r1.body.data.user.id as string, token: r1.body.data.accessToken as string };
    const s2 = { id: r2.body.data.user.id as string, token: r2.body.data.accessToken as string };

    const plan = await Membership.create({ name: 'EX', slug: 'ex-plan', tagline: 't', description: 'd', priceMonthly: 500, status: MEMBERSHIP_STATUS.ACTIVE });
    await Subscription.create([
      { user: s1.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 30), status: SUBSCRIPTION_STATUS.ACTIVE },
      { user: s2.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 30), status: SUBSCRIPTION_STATUS.ACTIVE },
    ]);

    const space = await Space.create({ name: 'Ext Room', slug: 'ext-room', category: SPACE_CATEGORIES.READING_LIBRARY, description: 'r', capacity: 5 });
    const seat = await Seat.create({ space: space._id, seatCode: 'E1' });
    const base = Date.now() + 86400000 * 2;

    const b1 = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ spaceId: space._id.toString(), seatId: seat._id.toString(), startTime: new Date(base).toISOString(), endTime: new Date(base + 3600000 * 2).toISOString() });

    const extOk = await request(app)
      .patch(`/api/v1/student/bookings/${b1.body.data.booking.id}/extend`)
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ extraHours: 1 });
    expect(extOk.status).toBe(200);

    await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${s2.token}`)
      .send({ spaceId: space._id.toString(), seatId: seat._id.toString(), startTime: new Date(base + 3600000 * 3).toISOString(), endTime: new Date(base + 3600000 * 5).toISOString() });

    const extConflict = await request(app)
      .patch(`/api/v1/student/bookings/${b1.body.data.booking.id}/extend`)
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ extraHours: 1 });
    expect(extConflict.status).toBe(409);
  });
});
