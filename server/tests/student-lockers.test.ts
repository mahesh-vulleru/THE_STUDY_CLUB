import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Membership } from '../src/models/Membership';
import { Subscription } from '../src/models/Subscription';
import { LockerReservation } from '../src/modules/student/lockerReservation.model';
import { MEMBERSHIP_STATUS, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_lockers_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Membership.deleteMany({}), Subscription.deleteMany({}), LockerReservation.deleteMany({})]);
});

describe('Student Dashboard – Locker Reservations', () => {
  it('enforces active membership, prevents double booking and restricts cancel to owner', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'L1', email: 'l1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'L2', email: 'l2@studyclub.in', password: 'Password123!' }),
    ]);
    const s1 = { id: r1.body.data.user.id as string, token: r1.body.data.accessToken as string };
    const s2 = { id: r2.body.data.user.id as string, token: r2.body.data.accessToken as string };

    const plan = await Membership.create({ name: 'LK', slug: 'lk-plan', tagline: 't', description: 'd', priceMonthly: 500, status: MEMBERSHIP_STATUS.ACTIVE });
    await Subscription.create([
      { user: s1.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 30), status: SUBSCRIPTION_STATUS.ACTIVE },
      { user: s2.id, membership: plan._id, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 86400000 * 30), status: SUBSCRIPTION_STATUS.ACTIVE },
    ]);

    const ok = await request(app)
      .post('/api/v1/student/lockers')
      .set('Authorization', `Bearer ${s1.token}`)
      .send({ lockerCode: 'L-05', days: 7 });
    expect(ok.status).toBe(201);

    const dup = await request(app)
      .post('/api/v1/student/lockers')
      .set('Authorization', `Bearer ${s2.token}`)
      .send({ lockerCode: 'L-05', days: 3 });
    expect(dup.status).toBe(409);

    const attack = await request(app)
      .delete(`/api/v1/student/lockers/${ok.body.data.reservation.id}`)
      .set('Authorization', `Bearer ${s2.token}`);
    expect(attack.status).toBe(404);
  });
});
