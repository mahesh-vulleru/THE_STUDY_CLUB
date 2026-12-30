import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Payment } from '../src/models/Payment';
import { PAYMENT_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_export_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Payment.deleteMany({})]);
});

describe('Student Dashboard – GST CSV Export', () => {
  it('exports only authenticated student payments with GST columns', async () => {
    const [rA, rB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'EA', email: 'ea@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'EB', email: 'eb@studyclub.in', password: 'Password123!' }),
    ]);

    await Payment.create({
      user: rA.body.data.user.id,
      amount: 1180,
      currency: 'INR',
      method: 'UPI',
      transactionRef: 'TSC-GST-1',
      status: PAYMENT_STATUS.PAID,
    });

    const csvA = await request(app)
      .get('/api/v1/student/payments/export')
      .set('Authorization', `Bearer ${rA.body.data.accessToken}`);
    expect(csvA.status).toBe(200);
    expect(csvA.text).toContain('TaxableAmount,CGST_9%,SGST_9%,TotalAmount');
    expect(csvA.text).toContain('1000.00');
    expect(csvA.text).toContain('TSC-GST-1');

    const csvB = await request(app)
      .get('/api/v1/student/payments/export')
      .set('Authorization', `Bearer ${rB.body.data.accessToken}`);
    expect(csvB.status).toBe(200);
    expect(csvB.text).not.toContain('TSC-GST-1');
  });
});
