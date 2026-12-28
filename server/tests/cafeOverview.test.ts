import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { env } from '../src/config/env';
import { ROLES } from '../src/constants/roles';
import { PAYMENT_STATUS } from '../src/constants/statuses';
import { Payment } from '../src/models/Payment';
import { User } from '../src/models/User';

function makeToken(userId: string, role: string, email: string) {
  return jwt.sign({ sub: userId, role, email }, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
}

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_cafe_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Payment.deleteMany({})]);
});

describe('GET /api/v1/cafe/overview', () => {
  it('blocks unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/cafe/overview');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('blocks STUDENT role with 403', async () => {
    const student = await User.create({
      fullName: 'Student User',
      email: 'student@studyclub.in',
      password: 'HashedPassword123!',
      role: ROLES.STUDENT,
    });
    const token = makeToken(student._id.toString(), student.role, student.email);

    const res = await request(app)
      .get('/api/v1/cafe/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid date range with 400', async () => {
    const manager = await User.create({
      fullName: 'Manager User',
      email: 'manager@studyclub.in',
      password: 'HashedPassword123!',
      role: ROLES.MANAGER,
    });
    const token = makeToken(manager._id.toString(), manager.role, manager.email);

    const res = await request(app)
      .get('/api/v1/cafe/overview?from=2026-12-20&to=2026-12-10')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns empty metrics safely when database has no orders', async () => {
    const staff = await User.create({
      fullName: 'Staff User',
      email: 'staff@studyclub.in',
      password: 'HashedPassword123!',
      role: ROLES.STAFF,
    });
    const token = makeToken(staff._id.toString(), staff.role, staff.email);

    const res = await request(app)
      .get('/api/v1/cafe/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.kpis.todayTotalSales).toBe(0);
    expect(res.body.data.kpis.todayTotalOrders).toBe(0);
    expect(res.body.data.kpis.averageOrderValue).toBe(0);
    expect(res.body.data.salesTrend).toEqual([]);
    expect(res.body.data.recentOrders).toEqual([]);
    expect(res.body.data.kpis.lowStockSupported).toBe(false);
  });

  it('computes KPIs and sales trend from real Payment records', async () => {
    const admin = await User.create({
      fullName: 'Admin User',
      email: 'admin@studyclub.in',
      password: 'HashedPassword123!',
      role: ROLES.ADMIN,
    });
    const token = makeToken(admin._id.toString(), admin.role, admin.email);

    await Payment.create([
      {
        user: admin._id,
        amount: 250,
        status: PAYMENT_STATUS.PAID,
        method: 'UPI',
        transactionRef: 'TXN-001',
      },
      {
        user: admin._id,
        amount: 150,
        status: PAYMENT_STATUS.PAID,
        method: 'CARD',
        transactionRef: 'TXN-002',
      },
      {
        user: admin._id,
        amount: 100,
        status: PAYMENT_STATUS.PENDING,
        method: 'UPI',
        transactionRef: 'TXN-003',
      },
    ]);

    const res = await request(app)
      .get('/api/v1/cafe/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.kpis.todayTotalSales).toBe(400);
    expect(res.body.data.kpis.todayTotalOrders).toBe(3);
    expect(res.body.data.kpis.pendingOrders).toBe(1);
    expect(res.body.data.kpis.completedOrders).toBe(2);
    expect(res.body.data.kpis.averageOrderValue).toBe(200);
    expect(res.body.data.recentOrders.length).toBe(3);
    expect(res.body.data.salesTrend.length).toBe(1);
  });
});
