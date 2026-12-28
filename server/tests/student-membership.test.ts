import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Membership } from '../src/models/Membership';
import { Subscription } from '../src/models/Subscription';
import { Payment } from '../src/models/Payment';
import { MEMBERSHIP_STATUS, PAYMENT_STATUS, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_membership_test');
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
    Payment.deleteMany({}),
  ]);
});

const registerStudent = async (email: string) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Test Student',
    email,
    password: 'Password123!',
  });
  return { token: res.body.data.accessToken as string, id: res.body.data.user.id as string };
};

describe('Student Dashboard – Feature 2: Membership & Subscription', () => {
  it('blocks unauthenticated access to membership routes', async () => {
    const [m, s] = await Promise.all([
      request(app).get('/api/v1/student/membership'),
      request(app).get('/api/v1/student/subscriptions'),
    ]);
    expect(m.status).toBe(401);
    expect(s.status).toBe(401);
  });

  it('computes price on server and forces PENDING payment/subscription status', async () => {
    const student = await registerStudent('buyer@studyclub.in');
    const plan = await Membership.create({
      name: 'Focus Monthly',
      slug: 'focus-monthly',
      tagline: 'Quiet desk access',
      description: 'Full access',
      priceMonthly: 1999,
      priceQuarterly: 5499,
      currency: 'INR',
      features: ['High-speed Wi-Fi', 'Power outlets'],
      status: MEMBERSHIP_STATUS.ACTIVE,
    });

    // Attempt client-side tampering of price and status
    const res = await request(app)
      .post('/api/v1/student/subscriptions')
      .set('Authorization', `Bearer ${student.token}`)
      .send({
        membershipId: plan._id.toString(),
        billingCycle: 'QUARTERLY',
        method: 'UPI',
        amount: 1,
        status: PAYMENT_STATUS.PAID,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.subscription.status).toBe(SUBSCRIPTION_STATUS.PENDING);
    expect(res.body.data.payment.status).toBe(PAYMENT_STATUS.PENDING);
    expect(res.body.data.payment.amount).toBe(5499);
    expect(res.body.data.payment.transactionRef).toMatch(/^TSC-SUB-/);
  });

  it('scopes subscription history strictly to the owning student', async () => {
    const studentA = await registerStudent('a@studyclub.in');
    const studentB = await registerStudent('b@studyclub.in');
    const plan = await Membership.create({
      name: 'Basic',
      slug: 'basic',
      tagline: 'Basic access',
      description: 'Basic',
      priceMonthly: 999,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });

    await request(app)
      .post('/api/v1/student/subscriptions')
      .set('Authorization', `Bearer ${studentB.token}`)
      .send({ membershipId: plan._id.toString(), billingCycle: 'MONTHLY', method: 'UPI' });

    const resA = await request(app)
      .get('/api/v1/student/subscriptions')
      .set('Authorization', `Bearer ${studentA.token}`);

    expect(resA.status).toBe(200);
    expect(resA.body.data.subscriptions).toHaveLength(0);
  });
});
