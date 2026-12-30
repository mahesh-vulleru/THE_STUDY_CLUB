import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app';
import { ROLES } from '../src/constants/roles';
import { BOOKING_STATUS, PAYMENT_STATUS, SEAT_STATUS, SPACE_CATEGORIES, SUBSCRIPTION_STATUS } from '../src/constants/statuses';
import { Booking } from '../src/models/Booking';
import { Membership } from '../src/models/Membership';
import { Payment } from '../src/models/Payment';
import { Seat } from '../src/models/Seat';
import { Space } from '../src/models/Space';
import { Subscription } from '../src/models/Subscription';
import { User } from '../src/models/User';
import { generateAccessToken } from '../src/services/authService';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Subscription.deleteMany({}),
    Membership.deleteMany({}),
    Payment.deleteMany({}),
    Booking.deleteMany({}),
    Seat.deleteMany({}),
    Space.deleteMany({}),
  ]);
});

describe('GET /api/v1/admin/overview', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/admin/overview');
    expect(res.status).toBe(401);
  });

  it('returns 403 when authenticated as a student', async () => {
    const student = await User.create({
      fullName: 'Student User',
      email: 'student@example.com',
      password: 'Password123!',
      role: ROLES.STUDENT,
      isActive: true,
    });
    const token = generateAccessToken(student);

    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('returns activeStudents count for authorized admin', async () => {
    const admin = await User.create({
      fullName: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
      role: ROLES.ADMIN,
      isActive: true,
    });

    await User.create([
      {
        fullName: 'Active Student 1',
        email: 's1@example.com',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Active Student 2',
        email: 's2@example.com',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Inactive Student',
        email: 's3@example.com',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: false,
      },
      {
        fullName: 'Staff Member',
        email: 'staff@example.com',
        password: 'Password123!',
        role: ROLES.STAFF,
        isActive: true,
      },
    ]);

    const membership = await Membership.create({
      name: 'Monthly Plan',
      price: 1000,
      durationDays: 30,
    });

    await Subscription.create([
      {
        user: admin._id,
        membership: membership._id,
        startDate: new Date(),
        endDate: new Date(Date.now() + 86400000),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      {
        user: admin._id,
        membership: membership._id,
        startDate: new Date(),
        endDate: new Date(Date.now() + 86400000),
        status: SUBSCRIPTION_STATUS.EXPIRED,
      },
    ]);

    const space = await Space.create({
      name: 'Main Reading Room',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      capacity: 20,
    });

    const todayNoon = new Date();
    todayNoon.setHours(12, 0, 0, 0);
    const tomorrowNoon = new Date(todayNoon);
    tomorrowNoon.setDate(tomorrowNoon.getDate() + 1);

    await Booking.create([
      {
        user: admin._id,
        space: space._id,
        startTime: todayNoon,
        endTime: new Date(todayNoon.getTime() + 3600000),
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: admin._id,
        space: space._id,
        startTime: todayNoon,
        endTime: new Date(todayNoon.getTime() + 3600000),
        status: BOOKING_STATUS.CANCELLED,
      },
      {
        user: admin._id,
        space: space._id,
        startTime: tomorrowNoon,
        endTime: new Date(tomorrowNoon.getTime() + 3600000),
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    await Seat.create([
      { space: space._id, seatCode: 'A1', status: SEAT_STATUS.OCCUPIED },
      { space: space._id, seatCode: 'A2', status: SEAT_STATUS.AVAILABLE },
      { space: space._id, seatCode: 'A3', status: SEAT_STATUS.MAINTENANCE },
    ]);

    const tenDaysAgo = new Date();
    tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

    await Payment.create([
      {
        user: admin._id,
        amount: 1500,
        status: PAYMENT_STATUS.PAID,
        paidAt: new Date(),
      },
      {
        user: admin._id,
        amount: 2000,
        status: PAYMENT_STATUS.PAID,
        paidAt: tenDaysAgo,
      },
      {
        user: admin._id,
        amount: 999,
        status: PAYMENT_STATUS.PENDING,
        paidAt: new Date(),
      },
      {
        user: admin._id,
        amount: 500,
        status: PAYMENT_STATUS.FAILED,
        paidAt: new Date(),
      },
    ]);

    const token = generateAccessToken(admin);
    const res = await request(app)
      .get('/api/v1/admin/overview?range=Last%207%20Days')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.activeStudents).toBe(2);
    expect(res.body.data.activeSubscriptions).toBe(1);
    expect(res.body.data.todayBookings).toBe(1);
    expect(res.body.data.workspaceOccupancy).toBe(50);
    expect(res.body.data.collections).toBe(1500);

    const res30 = await request(app)
      .get('/api/v1/admin/overview?range=Last%2030%20Days')
      .set('Authorization', `Bearer ${token}`);

    expect(res30.status).toBe(200);
    expect(res30.body.data.collections).toBe(3500);
  });
});
