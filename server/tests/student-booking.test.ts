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
import {
  MEMBERSHIP_STATUS,
  SEAT_STATUS,
  SPACE_CATEGORIES,
  SUBSCRIPTION_STATUS,
} from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_booking_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Membership.deleteMany({}),
    Subscription.deleteMany({}),
    Space.deleteMany({}),
    Seat.deleteMany({}),
    Booking.deleteMany({}),
  ]);
});

const setupStudent = async (email: string, withActivePlan = true) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Booking Student',
    email,
    password: 'Password123!',
  });
  const id = res.body.data.user.id as string;
  const token = res.body.data.accessToken as string;

  if (withActivePlan) {
    const plan = await Membership.create({
      name: `Plan-${email}`,
      slug: `plan-${email.replace(/[^a-z0-9]/gi, '')}`,
      tagline: 'Focus',
      description: 'Focus',
      priceMonthly: 1000,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });
    await Subscription.create({
      user: id,
      membership: plan._id,
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(Date.now() + 86400000 * 30),
      status: SUBSCRIPTION_STATUS.ACTIVE,
    });
  }
  return { id, token };
};

const futureSlot = (hoursAhead = 24, duration = 2) => {
  const start = new Date(Date.now() + hoursAhead * 3600000);
  const end = new Date(start.getTime() + duration * 3600000);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
};

describe('Student Dashboard – Feature 3: Seat Discovery & Booking', () => {
  it('rejects booking when student has no active membership', async () => {
    const student = await setupStudent('expired@studyclub.in', false);
    const space = await Space.create({
      name: 'Quiet Hall',
      slug: 'quiet-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet',
      capacity: 10,
    });
    const seat = await Seat.create({ space: space._id, seatCode: 'A1' });

    const res = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ spaceId: space._id.toString(), seatId: seat._id.toString(), ...futureSlot() });

    expect(res.status).toBe(403);
  });

  it('rejects overlapping bookings and maintenance seats on server', async () => {
    const sA = await setupStudent('sa@studyclub.in');
    const sB = await setupStudent('sb@studyclub.in');
    const space = await Space.create({
      name: 'Main Room',
      slug: 'main-room',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Main',
      capacity: 20,
    });
    const goodSeat = await Seat.create({ space: space._id, seatCode: 'B1' });
    const badSeat = await Seat.create({
      space: space._id,
      seatCode: 'B2',
      status: SEAT_STATUS.MAINTENANCE,
    });

    const slot = futureSlot(48, 2);

    const first = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${sA.token}`)
      .send({ spaceId: space._id.toString(), seatId: goodSeat._id.toString(), ...slot });
    expect(first.status).toBe(201);
    expect(first.body.data.booking.reference).toMatch(/^TSC-BK-/);

    const overlap = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${sB.token}`)
      .send({ spaceId: space._id.toString(), seatId: goodSeat._id.toString(), ...slot });
    expect(overlap.status).toBe(409);

    const maint = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${sB.token}`)
      .send({ spaceId: space._id.toString(), seatId: badSeat._id.toString(), ...slot });
    expect(maint.status).toBe(409);
  });

  it('prevents Student B from cancelling Student A booking', async () => {
    const sA = await setupStudent('owner@studyclub.in');
    const sB = await setupStudent('other@studyclub.in');
    const space = await Space.create({
      name: 'Pod Zone',
      slug: 'pod-zone',
      category: SPACE_CATEGORIES.MEETING_POD,
      description: 'Pods',
      capacity: 5,
    });
    const seat = await Seat.create({ space: space._id, seatCode: 'P1' });

    const created = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${sA.token}`)
      .send({ spaceId: space._id.toString(), seatId: seat._id.toString(), ...futureSlot(30, 1) });

    const attack = await request(app)
      .delete(`/api/v1/student/bookings/${created.body.data.booking.id}`)
      .set('Authorization', `Bearer ${sB.token}`);
    expect(attack.status).toBe(404);
  });
});
