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
import { BookingInvite } from '../src/modules/student/bookingInvite.model';
import { MEMBERSHIP_STATUS, SPACE_CATEGORIES, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_invites_test');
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
    BookingInvite.deleteMany({}),
  ]);
});

describe('Student Dashboard – Study Buddy Invites', () => {
  it('invites registered buddy, sends notification, and lets buddy respond', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'Host', email: 'host@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'Buddy', email: 'buddy@studyclub.in', password: 'Password123!' }),
    ]);
    const s1 = { id: r1.body.data.user.id as string, token: r1.body.data.accessToken as string };
    const s2 = { id: r2.body.data.user.id as string, token: r2.body.data.accessToken as string };

    const plan = await Membership.create({ name: 'Pod Plan', slug: 'pod-plan', tagline: 't', description: 'd', priceMonthly: 500, status: MEMBERSHIP_STATUS.ACTIVE });
    await Subscription.create({ user: s1.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 30), status: SUBSCRIPTION_STATUS.ACTIVE });

    const space = await Space.create({ name: 'Pod A', slug: 'pod-a-inv', category: SPACE_CATEGORIES.MEETING_POD, description: 'p', capacity: 4 });
    const seat = await Seat.create({ space: space._id, seatCode: 'PA1' });
    const booking = await request(app)
      .post('/api/v1/student/bookings')
      .set('Authorization', `Bearer ${s1.token}`)
      .send({
        spaceId: space._id.toString(),
        seatId: seat._id.toString(),
        startTime: new Date(Date.now() + 86400000 * 2).toISOString(),
        endTime: new Date(Date.now() + 86400000 * 2 + 7200000).toISOString(),
      });

    const inv = await request(app)
      .post(`/api/v1/student/bookings/${booking.body.data.booking.id}/invite`)
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ email: 'buddy@studyclub.in' });
    expect(inv.status).toBe(201);

    const notifs = await Notification.find({ user: s2.id });
    expect(notifs).toHaveLength(1);

    const resp = await request(app)
      .patch(`/api/v1/student/invites/${inv.body.data.invite.id}/respond`)
      .set('Authorization', `Bearer ${s2.token}`)
      .send({ status: 'ACCEPTED' });
    expect(resp.status).toBe(200);
    expect(resp.body.data.invite.status).toBe('ACCEPTED');
  });
});
