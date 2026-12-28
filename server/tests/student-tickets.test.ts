import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { SupportTicket } from '../src/modules/student/supportTicket.model';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_tickets_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), SupportTicket.deleteMany({})]);
});

describe('Student Dashboard – Support Tickets', () => {
  it('forces OPEN status and restricts closing to owner', async () => {
    const [rA, rB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'TA', email: 'ta@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'TB', email: 'tb@studyclub.in', password: 'Password123!' }),
    ]);
    const tA = rA.body.data.accessToken as string;
    const tB = rB.body.data.accessToken as string;

    const create = await request(app)
      .post('/api/v1/student/tickets')
      .set('Authorization', `Bearer ${tA}`)
      .send({
        category: 'PAYMENT',
        subject: 'Pending UPI payment',
        message: 'Money debited but status is pending.',
        paymentRef: 'TSC-SUB-1234ABCD',
        status: 'RESOLVED',
      });

    expect(create.status).toBe(201);
    expect(create.body.data.ticket.status).toBe('OPEN');
    expect(create.body.data.ticket.reference).toMatch(/^TSC-TKT-/);

    const attack = await request(app)
      .patch(`/api/v1/student/tickets/${create.body.data.ticket.id}/close`)
      .set('Authorization', `Bearer ${tB}`);
    expect(attack.status).toBe(404);

    const close = await request(app)
      .patch(`/api/v1/student/tickets/${create.body.data.ticket.id}/close`)
      .set('Authorization', `Bearer ${tA}`);
    expect(close.status).toBe(200);
    expect(close.body.data.ticket.status).toBe('CLOSED');
  });
});
