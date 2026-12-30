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
import { Notification } from '../src/models/Notification';
import { WaitlistEntry } from '../src/modules/student/waitlist.model';
import { MEMBERSHIP_STATUS, SPACE_CATEGORIES, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_waitlist_test');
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
    Notification.deleteMany({}),
    WaitlistEntry.deleteMany({}),
  ]);
});

describe('Student Dashboard – Waitlist Alerts', () => {
  it('notifies waitlisted student when overlapping booking is cancelled', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'S1', email: 'w1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'S2', email: 'w2@studyclub.in', password: 'Password123!' }),
    ]);
    const s1 = { id: r1.body.data.user.id as string, token: r1.body.data.accessToken as string };
    const s2 = { id: r2.body.data.user.id as string, token: r2.body.data.accessToken as string };

    const plan = await Membership.create({ name: 'WL Plan', slug: 'wl-plan', tagline: 't', description: 'd', priceMonthly: 500, status: MEMBERSHIP_STATUS.ACTIVE });
    await Subscription.create({ user: s1.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 10), status: SUBSCRIPTION_STATUS.ACTIVE });

    const space = await Space.create({ name: 'Lab', slug: 'wl-lab', category: SPACE_CATEGORIES.INNOVATION_LAB, description: 'l', capacity: 1 });
    const seat = await Seat.create({ space: space._id, seatCode: 'L1' });

    const startTime = new Date(Date.now() + 86400000 * 2).toISOString();
    const endTime = new Date(Date.now() + 86400000 * 2 + 7200000).toISOString();

    const booking = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ spaceId: space._id.toString(), seatId: seat._id.toString(), startTime, endTime });

    const join = await request(app)
      .post('/api/v1/student/waitlist')
      .set('Authorization', `Bearer ${s2.token}`)
      .send({ spaceId: space._id.toString(), startTime, endTime });
    expect(join.status).toBe(201);

    await request(app)
      .delete(`/api/v1/student/bookings/${booking.body.data.booking.id}`)
      .set('Authorization', `Bearer ${s1.token}`);

    const notifs = await Notification.find({ user: s2.id });
    expect(notifs).toHaveLength(1);
    expect(notifs[0].title).toBe('Seat Opened Up');
  });
});
