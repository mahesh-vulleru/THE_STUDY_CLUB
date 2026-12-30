import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Payment } from '../src/models/Payment';
import { PAYMENT_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_payments_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Payment.deleteMany({})]);
});

const register = async (email: string) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Pay Student',
    email,
    password: 'Password123!',
  });
  return { id: res.body.data.user.id as string, token: res.body.data.accessToken as string };
};

describe('Student Dashboard – Feature 4: Payments & Receipts', () => {
  it('prevents Student B from viewing Student A payments or receipt', async () => {
    const sA = await register('pa@studyclub.in');
    const sB = await register('pb@studyclub.in');

    const pay = await Payment.create({
      user: sA.id,
      amount: 1999,
      currency: 'INR',
      method: 'UPI',
      transactionRef: 'TSC-TEST-001',
      status: PAYMENT_STATUS.PAID,
      paidAt: new Date(),
    });

    const listB = await request(app)
      .get('/api/v1/student/payments')
      .set('Authorization', `Bearer ${sB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.payments).toHaveLength(0);

    const receiptB = await request(app)
      .get(`/api/v1/student/receipts/${pay._id}`)
      .set('Authorization', `Bearer ${sB.token}`);
    expect(receiptB.status).toBe(404);

    const receiptA = await request(app)
      .get(`/api/v1/student/receipts/${pay._id}`)
      .set('Authorization', `Bearer ${sA.token}`);
    expect(receiptA.status).toBe(200);
    expect(receiptA.body.data.receipt.receiptNumber).toMatch(/^TSC-RCP-/);
  });

  it('has no endpoint for client to mark a payment PAID', async () => {
    const sA = await register('tamper@studyclub.in');
    const pay = await Payment.create({
      user: sA.id,
      amount: 999,
      currency: 'INR',
      method: 'UPI',
      status: PAYMENT_STATUS.PENDING,
    });

    const patchRes = await request(app)
      .patch(`/api/v1/student/payments/${pay._id}`)
      .set('Authorization', `Bearer ${sA.token}`)
      .send({ status: PAYMENT_STATUS.PAID });
    expect(patchRes.status).toBe(404);

    const refreshed = await Payment.findById(pay._id);
    expect(refreshed?.status).toBe(PAYMENT_STATUS.PENDING);
  });
});
