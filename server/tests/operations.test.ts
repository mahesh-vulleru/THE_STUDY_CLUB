import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app';
import { env } from '../src/config/env';
import { ROLES, UserRole } from '../src/constants/roles';
import { BOOKING_STATUS, SEAT_STATUS, SPACE_CATEGORIES } from '../src/constants/statuses';
import { Booking } from '../src/models/Booking';
import { Seat } from '../src/models/Seat';
import { Space } from '../src/models/Space';
import { User } from '../src/models/User';

let mongoServer: MongoMemoryServer;

const createUserWithToken = async (role: UserRole, email: string, fullName: string) => {
  const user = await User.create({
    fullName,
    email,
    password: 'Password123!',
    role,
    isActive: true,
  });

  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );

  return { user, token };
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    Booking.deleteMany({}),
    Seat.deleteMany({}),
    Space.deleteMany({}),
    User.deleteMany({}),
  ]);
});

describe('GET /api/v1/operations/today', () => {
  it('blocks unauthenticated requests with 401 and STUDENT requests with 403', async () => {
    const unauthRes = await request(app).get('/api/v1/operations/today');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);

    const { token: studentToken } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Student Member'
    );

    const studentRes = await request(app)
      .get('/api/v1/operations/today')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(studentRes.status).toBe(403);
    expect(studentRes.body.success).toBe(false);
  });

  it('allows STAFF, MANAGER, and ADMIN roles and omits financial or admin-only fields', async () => {
    const [{ token: staffToken }, { token: managerToken }, { token: adminToken }] =
      await Promise.all([
        createUserWithToken(ROLES.STAFF, 'staff@studyclub.in', 'Desk Staff'),
        createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Floor Manager'),
        createUserWithToken(ROLES.ADMIN, 'admin@studyclub.in', 'Club Admin'),
      ]);

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet study hall',
      capacity: 10,
      hourlyRate: 250,
      floor: '1st Floor',
      isActive: true,
    });

    const { user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'member@studyclub.in',
      'Ananya Rao'
    );

    const now = new Date();
    const upcomingStart = new Date(now.getTime() + 60 * 60 * 1000);
    const upcomingEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    await Booking.create({
      user: student._id,
      space: space._id,
      startTime: upcomingStart,
      endTime: upcomingEnd,
      status: BOOKING_STATUS.CONFIRMED,
    });

    for (const token of [staffToken, managerToken, adminToken]) {
      const res = await request(app)
        .get('/api/v1/operations/today')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const serialized = JSON.stringify(res.body.data);
      expect(serialized).not.toContain('hourlyRate');
      expect(serialized).not.toContain('250');
      expect(serialized).not.toContain('member@studyclub.in');
      expect(serialized).not.toContain('refreshTokenHash');
      expect(serialized).not.toContain('auditLogs');
    }
  });

  it('returns zeroed metrics when database has no spaces, seats, or bookings', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );

    const res = await request(app)
      .get('/api/v1/operations/today')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      todayTotalBookings: 0,
      upcomingBookings: 0,
      todayArrivals: 0,
      activeCheckIns: 0,
      availableSeats: 0,
      occupancyPercentage: 0,
      totalSeats: 0,
      occupiedSeats: 0,
      maintenanceSeats: 0,
    });
    expect(res.body.data.spaces).toEqual([]);
    expect(res.body.data.upcomingSchedule).toEqual([]);
  });

  it('calculates accurate operational statistics from Booking, Seat, and Space models', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { user: studentA } = await createUserWithToken(
      ROLES.STUDENT,
      'student.a@studyclub.in',
      'Aarav Mehta'
    );
    const { user: studentB } = await createUserWithToken(
      ROLES.STUDENT,
      'student.b@studyclub.in',
      'Diya Kapoor'
    );

    const activeSpace = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      hourlyRate: 150,
      floor: '1st Floor',
      isActive: true,
    });

    const inactiveSpace = await Space.create({
      name: 'Archived Room',
      slug: 'archived-room',
      category: SPACE_CATEGORIES.MEETING_POD,
      description: 'Inactive space',
      capacity: 20,
      hourlyRate: 500,
      floor: '3rd Floor',
      isActive: false,
    });

    const [seat1, seat2, seat3, seat4, seat5] = await Seat.create([
      { space: activeSpace._id, seatCode: 'A1', status: SEAT_STATUS.OCCUPIED },
      { space: activeSpace._id, seatCode: 'A2', status: SEAT_STATUS.AVAILABLE },
      { space: activeSpace._id, seatCode: 'A3', status: SEAT_STATUS.AVAILABLE },
      { space: activeSpace._id, seatCode: 'A4', status: SEAT_STATUS.AVAILABLE },
      { space: activeSpace._id, seatCode: 'A5', status: SEAT_STATUS.MAINTENANCE },
    ]);

    // Seat in inactive space should be ignored
    await Seat.create({
      space: inactiveSpace._id,
      seatCode: 'Z1',
      status: SEAT_STATUS.AVAILABLE,
    });

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    // 1. Active check-in today (on seat1, already OCCUPIED)
    const activeStart = new Date(startOfToday.getTime() + 60 * 60 * 1000);
    const activeEnd = new Date(startOfToday.getTime() + 23 * 60 * 60 * 1000);

    // 2. Completed booking earlier today
    const completedStart = new Date(startOfToday.getTime() + 30 * 60 * 1000);
    const completedEnd = new Date(startOfToday.getTime() + 90 * 60 * 1000);

    // 3. Upcoming booking later today (or 2h from now; test within same day window if possible)
    const twoHoursAhead = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 0, 0);
    const upcomingTodayStart =
      twoHoursAhead < endOfToday ? twoHoursAhead : new Date(endOfToday.getTime() - 2 * 60 * 1000);
    const upcomingTodayEnd = new Date(upcomingTodayStart.getTime() + 60 * 1000);

    // 4. Cancelled booking today (should not count in todayTotalBookings)
    const cancelledStart = new Date(startOfToday.getTime() + 2 * 60 * 60 * 1000);
    const cancelledEnd = new Date(startOfToday.getTime() + 3 * 60 * 60 * 1000);

    // 5. Yesterday booking (should not count in todayTotalBookings or todayArrivals)
    const yesterdayStart = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayEnd = new Date(startOfToday.getTime() - 22 * 60 * 60 * 1000);

    // 6. Tomorrow confirmed booking (counts in upcomingBookings, not todayTotalBookings)
    const tomorrowStart = new Date(startOfToday.getTime() + 30 * 60 * 60 * 1000);
    const tomorrowEnd = new Date(startOfToday.getTime() + 32 * 60 * 60 * 1000);

    await Booking.create([
      {
        user: studentA._id,
        space: activeSpace._id,
        seat: seat1._id,
        startTime: activeStart,
        endTime: activeEnd,
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: studentB._id,
        space: activeSpace._id,
        seat: seat2._id,
        startTime: completedStart,
        endTime: completedEnd,
        status: BOOKING_STATUS.COMPLETED,
      },
      {
        user: studentB._id,
        space: activeSpace._id,
        seat: seat3._id,
        startTime: upcomingTodayStart,
        endTime: upcomingTodayEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: studentA._id,
        space: activeSpace._id,
        seat: seat4._id,
        startTime: cancelledStart,
        endTime: cancelledEnd,
        status: BOOKING_STATUS.CANCELLED,
      },
      {
        user: studentA._id,
        space: activeSpace._id,
        startTime: yesterdayStart,
        endTime: yesterdayEnd,
        status: BOOKING_STATUS.COMPLETED,
      },
      {
        user: studentA._id,
        space: activeSpace._id,
        startTime: tomorrowStart,
        endTime: tomorrowEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    expect(seat5.status).toBe(SEAT_STATUS.MAINTENANCE);

    const res = await request(app)
      .get('/api/v1/operations/today')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      todayTotalBookings: 3, // CHECKED_IN + COMPLETED + CONFIRMED today
      upcomingBookings: 2, // upcomingToday + tomorrow CONFIRMED
      todayArrivals: 2, // CHECKED_IN + COMPLETED today
      activeCheckIns: 1, // CHECKED_IN
      availableSeats: 3, // A2, A3, A4
      occupancyPercentage: 25, // 1 occupied out of 4 operational seats (A5 is maintenance)
      totalSeats: 5,
      occupiedSeats: 1,
      maintenanceSeats: 1,
    });

    expect(res.body.data.spaces).toHaveLength(1);
    expect(res.body.data.spaces[0]).toMatchObject({
      name: 'Silent Reading Hall',
      floor: '1st Floor',
      totalSeats: 5,
      availableSeats: 3,
      occupiedSeats: 1,
      maintenanceSeats: 1,
      occupancyPercentage: 25,
    });

    expect(res.body.data.upcomingSchedule).toHaveLength(1);
    expect(res.body.data.upcomingSchedule[0]).toMatchObject({
      memberName: 'Diya Kapoor',
      spaceName: 'Silent Reading Hall',
      seatCode: 'A3',
      status: BOOKING_STATUS.CONFIRMED,
    });
  });

  it('falls back to Space capacity when no Seat documents exist for an active space', async () => {
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );
    const { user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Kabir Singh'
    );

    const space = await Space.create({
      name: 'Open Coworking Commons',
      slug: 'open-coworking-commons',
      category: SPACE_CATEGORIES.COWORKING_DESK,
      description: 'Open coworking area',
      capacity: 20,
      floor: 'Ground Floor',
      isActive: true,
    });

    const now = new Date();
    await Booking.create([
      {
        user: student._id,
        space: space._id,
        startTime: new Date(now.getTime() - 30 * 60 * 1000),
        endTime: new Date(now.getTime() + 90 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: student._id,
        space: space._id,
        startTime: new Date(now.getTime() - 20 * 60 * 1000),
        endTime: new Date(now.getTime() + 90 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
    ]);

    const res = await request(app)
      .get('/api/v1/operations/today')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toMatchObject({
      activeCheckIns: 2,
      availableSeats: 18,
      occupiedSeats: 2,
      totalSeats: 20,
      occupancyPercentage: 10,
    });
  });
});
