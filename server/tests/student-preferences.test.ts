import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Membership } from '../src/models/Membership';
import { Subscription } from '../src/models/Subscription';
import { StudentPreference } from '../src/modules/student/studentPreference.model';
import { MEMBERSHIP_STATUS, SUBSCRIPTION_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_prefs_test');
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
    StudentPreference.deleteMany({}),
  ]);
});

describe('Student Dashboard – Auto-Renew & Preferences', () => {
  it('updates own notification preferences and toggles own autoRenew only', async () => {
    const [rA, rB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'PA', email: 'p1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'PB', email: 'p2@studyclub.in', password: 'Password123!' }),
    ]);
    const idA = rA.body.data.user.id as string;
    const tA = rA.body.data.accessToken as string;
    const tB = rB.body.data.accessToken as string;

    const plan = await Membership.create({ name: 'Pref Plan', slug: 'pref-plan', tagline: 't', description: 'd', priceMonthly: 500, status: MEMBERSHIP_STATUS.ACTIVE });
    const sub = await Subscription.create({
      user: idA,
      membership: plan._id,
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000 * 30),
      status: SUBSCRIPTION_STATUS.ACTIVE,
      autoRenew: false,
    });

    const attack = await request(app)
      .patch(`/api/v1/student/subscriptions/${sub._id}/auto-renew`)
      .set('Authorization', `Bearer ${tB}`)
      .send({ autoRenew: true });
    expect(attack.status).toBe(404);

    const toggle = await request(app)
      .patch(`/api/v1/student/subscriptions/${sub._id}/auto-renew`)
      .set('Authorization', `Bearer ${tA}`)
      .send({ autoRenew: true });
    expect(toggle.status).toBe(200);
    expect(toggle.body.data.subscription.autoRenew).toBe(true);

    const pref = await request(app)
      .patch('/api/v1/student/preferences')
      .set('Authorization', `Bearer ${tA}`)
      .send({ emailDigest: true, announcements: false });
    expect(pref.status).toBe(200);
    expect(pref.body.data.preferences.emailDigest).toBe(true);
    expect(pref.body.data.preferences.announcements).toBe(false);
  });
});
