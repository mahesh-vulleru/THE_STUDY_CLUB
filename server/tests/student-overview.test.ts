import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Notification } from '../src/models/Notification';
import { Payment } from '../src/models/Payment';
import { ROLES } from '../src/constants/roles';
import { PAYMENT_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_overview_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Notification.deleteMany({}),
    Payment.deleteMany({}),
  ]);
});

const registerAndLogin = async (email: string, fullName: string) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName,
    email,
    password: 'Password123!',
  });
  return { token: res.body.data.accessToken as string, id: res.body.data.user.id as string };
};

describe('Student Dashboard – Feature 1: Overview & Profile', () => {
  it('blocks unauthenticated access to GET /api/v1/student/overview', async () => {
    const res = await request(app).get('/api/v1/student/overview');
    expect(res.status).toBe(401);
  });

  it('scopes overview data strictly to the authenticated student', async () => {
    const studentA = await registerAndLogin('studentA@studyclub.in', 'Student A');
    const studentB = await registerAndLogin('studentB@studyclub.in', 'Student B');

    await Notification.create([
      { user: studentA.id, title: 'For A', message: 'A note', isRead: false },
      { user: studentB.id, title: 'For B1', message: 'B note 1', isRead: false },
      { user: studentB.id, title: 'For B2', message: 'B note 2', isRead: false },
    ]);

    await Payment.create({
      user: studentB.id,
      amount: 2500,
      currency: 'INR',
      method: 'UPI',
      status: PAYMENT_STATUS.PAID,
    });

    const resA = await request(app)
      .get('/api/v1/student/overview')
      .set('Authorization', `Bearer ${studentA.token}`);

    expect(resA.status).toBe(200);
    expect(resA.body.success).toBe(true);
    expect(resA.body.data.unreadNotifications).toBe(1);
    expect(resA.body.data.recentPayment).toBeNull();
    expect(resA.body.data.membership).toBeNull();
    expect(resA.body.data.nextBooking).toBeNull();
  });

  it('updates approved profile fields and prevents role escalation', async () => {
    const student = await registerAndLogin('profile@studyclub.in', 'Old Name');

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${student.token}`)
      .send({
        fullName: 'New Name',
        phone: '9876543210',
        institution: 'NIT Warangal',
        courseOrField: 'CS',
        role: ROLES.ADMIN,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.user.fullName).toBe('New Name');
    expect(res.body.data.user.institution).toBe('NIT Warangal');
    expect(res.body.data.user.role).toBe(ROLES.STUDENT);

    const bad = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${student.token}`)
      .send({});
    expect(bad.status).toBe(400);
  });
});
