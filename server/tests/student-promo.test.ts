import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Membership } from '../src/models/Membership';
import { PromoCode } from '../src/modules/student/promoCode.model';
import { MEMBERSHIP_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_promo_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Membership.deleteMany({}), PromoCode.deleteMany({})]);
});

describe('Student Dashboard – Referral & Promo Codes', () => {
  it('applies valid promo discount strictly on server and rejects invalid code', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Promo Student',
      email: 'promo@studyclub.in',
      password: 'Password123!',
    });
    const token = reg.body.data.accessToken as string;

    const plan = await Membership.create({
      name: 'Promo Plan',
      slug: 'promo-plan',
      tagline: 't',
      description: 'd',
      priceMonthly: 2000,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });
    await PromoCode.create({
      code: 'STUDY20',
      discountPercent: 20,
      maxUses: 5,
      usedCount: 0,
      expiresAt: new Date(Date.now() + 86400000 * 7),
      isActive: true,
    });

    const bad = await request(app)
      .post('/api/v1/student/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({ membershipId: plan._id.toString(), billingCycle: 'MONTHLY', method: 'UPI', promoCode: 'NOPE' });
    expect(bad.status).toBe(400);

    const ok = await request(app)
      .post('/api/v1/student/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({ membershipId: plan._id.toString(), billingCycle: 'MONTHLY', method: 'UPI', promoCode: 'study20', discountAmount: 1999 });
    expect(ok.status).toBe(201);
    expect(ok.body.data.payment.amount).toBe(1600);
    expect(ok.body.data.payment.discountAmount).toBe(400);
    expect(ok.body.data.payment.promoCode).toBe('STUDY20');

    const ref = await request(app)
      .get('/api/v1/student/referral')
      .set('Authorization', `Bearer ${token}`);
    expect(ref.status).toBe(200);
    expect(ref.body.data.referral.referralCode).toMatch(/^TSC-REF-/);
  });
});
