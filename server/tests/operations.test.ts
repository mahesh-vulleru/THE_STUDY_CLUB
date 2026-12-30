import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app';
import { env } from '../src/config/env';
import { ROLES, UserRole } from '../src/constants/roles';
import {
  BOOKING_STATUS,
  CHECK_IN_STATUS,
  MEMBERSHIP_STATUS,
  SEAT_STATUS,
  SPACE_CATEGORIES,
  SUBSCRIPTION_STATUS,
} from '../src/constants/statuses';
import { AuditLog } from '../src/models/AuditLog';
import { Booking } from '../src/models/Booking';
import { CheckIn } from '../src/models/CheckIn';
import { Membership } from '../src/models/Membership';
import { Seat } from '../src/models/Seat';
import { Space } from '../src/models/Space';
import { Subscription } from '../src/models/Subscription';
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
    AuditLog.deleteMany({}),
    Booking.deleteMany({}),
    CheckIn.deleteMany({}),
    Membership.deleteMany({}),
    Seat.deleteMany({}),
    Space.deleteMany({}),
    Subscription.deleteMany({}),
    User.deleteMany({}),
  ]);
  await CheckIn.init();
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

describe('GET /api/v1/operations/bookings', () => {
  it('enforces staff and authorized manager permissions and rejects invalid query filters', async () => {
    const unauthRes = await request(app).get('/api/v1/operations/bookings');
    expect(unauthRes.status).toBe(401);

    const [{ token: studentToken }, { token: staffToken }, { token: managerToken }] =
      await Promise.all([
        createUserWithToken(ROLES.STUDENT, 'student@studyclub.in', 'Student User'),
        createUserWithToken(ROLES.STAFF, 'staff@studyclub.in', 'Staff User'),
        createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Manager User'),
      ]);

    const studentRes = await request(app)
      .get('/api/v1/operations/bookings')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);

    const badDateRes = await request(app)
      .get('/api/v1/operations/bookings?date=invalid-date')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badDateRes.status).toBe(400);

    const badStatusRes = await request(app)
      .get('/api/v1/operations/bookings?status=BOGUS')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(badStatusRes.status).toBe(400);

    const staffRes = await request(app)
      .get('/api/v1/operations/bookings')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.data.bookings).toEqual([]);
  });

  it('returns only today eligible upcoming CONFIRMED bookings ordered by startTime', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { user: studentA } = await createUserWithToken(
      ROLES.STUDENT,
      'aarav@studyclub.in',
      'Aarav Mehta'
    );
    const { user: studentB } = await createUserWithToken(
      ROLES.STUDENT,
      'ananya@studyclub.in',
      'Ananya Rao'
    );

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 30,
      hourlyRate: 200,
      floor: '1st Floor',
      isActive: true,
    });

    const [seatA, seatB] = await Seat.create([
      { space: space._id, seatCode: 'S01', status: SEAT_STATUS.AVAILABLE },
      { space: space._id, seatCode: 'S02', status: SEAT_STATUS.AVAILABLE },
    ]);

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 0, 0);

    const earlierUpcomingStart = new Date(
      Math.min(now.getTime() + 30 * 60 * 1000, endOfToday.getTime() - 4 * 60 * 1000)
    );
    const earlierUpcomingEnd = new Date(earlierUpcomingStart.getTime() + 60 * 1000);

    const laterUpcomingStart = new Date(
      Math.min(now.getTime() + 90 * 60 * 1000, endOfToday.getTime() - 2 * 60 * 1000)
    );
    const laterUpcomingEnd = new Date(laterUpcomingStart.getTime() + 60 * 1000);

    const pastTodayStart = new Date(startOfToday.getTime() + 10 * 60 * 1000);
    const pastTodayEnd = new Date(startOfToday.getTime() + 20 * 60 * 1000);

    const tomorrowStart = new Date(startOfToday.getTime() + 30 * 60 * 60 * 1000);
    const tomorrowEnd = new Date(startOfToday.getTime() + 32 * 60 * 60 * 1000);

    // Create out of chronological order to verify ascending startTime sorting
    const [laterBooking, earlierBooking] = await Booking.create([
      {
        user: studentB._id,
        space: space._id,
        seat: seatB._id,
        startTime: laterUpcomingStart,
        endTime: laterUpcomingEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: studentA._id,
        space: space._id,
        seat: seatA._id,
        startTime: earlierUpcomingStart,
        endTime: earlierUpcomingEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      // Past today CONFIRMED -> excluded
      {
        user: studentA._id,
        space: space._id,
        startTime: pastTodayStart,
        endTime: pastTodayEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      // Upcoming today CANCELLED -> excluded
      {
        user: studentA._id,
        space: space._id,
        startTime: earlierUpcomingStart,
        endTime: earlierUpcomingEnd,
        status: BOOKING_STATUS.CANCELLED,
      },
      // Upcoming today CHECKED_IN -> excluded by default CONFIRMED filter
      {
        user: studentB._id,
        space: space._id,
        startTime: earlierUpcomingStart,
        endTime: earlierUpcomingEnd,
        status: BOOKING_STATUS.CHECKED_IN,
      },
      // Tomorrow CONFIRMED -> excluded when fetching today's upcoming bookings
      {
        user: studentA._id,
        space: space._id,
        startTime: tomorrowStart,
        endTime: tomorrowEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    const res = await request(app)
      .get('/api/v1/operations/bookings')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.bookings).toHaveLength(2);

    expect(res.body.data.bookings[0]).toMatchObject({
      id: earlierBooking._id.toString(),
      bookingReference: `BK-${earlierBooking._id.toString().slice(-6).toUpperCase()}`,
      studentName: 'Aarav Mehta',
      seatNumber: 'S01',
      workspace: 'Silent Reading Hall',
      workspaceFloor: '1st Floor',
      status: BOOKING_STATUS.CONFIRMED,
    });

    expect(res.body.data.bookings[1]).toMatchObject({
      id: laterBooking._id.toString(),
      bookingReference: `BK-${laterBooking._id.toString().slice(-6).toUpperCase()}`,
      studentName: 'Ananya Rao',
      seatNumber: 'S02',
      workspace: 'Silent Reading Hall',
      status: BOOKING_STATUS.CONFIRMED,
    });

    const serialized = JSON.stringify(res.body.data);
    expect(serialized).not.toContain('aarav@studyclub.in');
    expect(serialized).not.toContain('hourlyRate');
  });

  it('supports backend date and status query filtering', async () => {
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );
    const { user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Kabir Verma'
    );

    const space = await Space.create({
      name: 'Innovation Lab',
      slug: 'innovation-lab',
      category: SPACE_CATEGORIES.INNOVATION_LAB,
      description: 'Lab pods',
      capacity: 12,
      floor: '2nd Floor',
      isActive: true,
    });

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const tomorrow = new Date(startOfToday);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tomorrowYmd = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    await Booking.create([
      {
        user: student._id,
        space: space._id,
        startTime: new Date(startOfToday.getTime() + 60 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: student._id,
        space: space._id,
        startTime: new Date(tomorrow.getTime() + 10 * 60 * 60 * 1000),
        endTime: new Date(tomorrow.getTime() + 12 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    const tomorrowRes = await request(app)
      .get(`/api/v1/operations/bookings?date=${tomorrowYmd}`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(tomorrowRes.status).toBe(200);
    expect(tomorrowRes.body.data.total).toBe(1);
    expect(tomorrowRes.body.data.bookings[0]).toMatchObject({
      studentName: 'Kabir Verma',
      seatNumber: null,
      workspace: 'Innovation Lab',
      status: BOOKING_STATUS.CONFIRMED,
    });

    const checkedInRes = await request(app)
      .get('/api/v1/operations/bookings?status=CHECKED_IN&upcoming=false')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(checkedInRes.status).toBe(200);
    expect(checkedInRes.body.data.total).toBe(1);
    expect(checkedInRes.body.data.bookings[0].status).toBe(BOOKING_STATUS.CHECKED_IN);
  });
});

describe('GET /api/v1/operations/today – Student Arrivals & Filtering', () => {
  it('returns today arrivals with membership IDs, actual arrival times, counts, and supports arrivalStatus filters', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );
    const { token: studentToken, user: studentArrived } = await createUserWithToken(
      ROLES.STUDENT,
      'arrived@studyclub.in',
      'Aarav Sharma'
    );
    const { user: studentExpected } = await createUserWithToken(
      ROLES.STUDENT,
      'expected@studyclub.in',
      'Diya Patel'
    );
    const { user: studentNoShow } = await createUserWithToken(
      ROLES.STUDENT,
      'noshow@studyclub.in',
      'Rohan Das'
    );

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 30,
      floor: '1st Floor',
      isActive: true,
    });

    const [seat1, seat2] = await Seat.create([
      { space: space._id, seatCode: 'A01', status: SEAT_STATUS.OCCUPIED },
      { space: space._id, seatCode: 'A02', status: SEAT_STATUS.AVAILABLE },
    ]);

    const membership = await Membership.create({
      name: 'Scholar Monthly',
      slug: 'scholar-monthly',
      tagline: 'Monthly access',
      description: 'Full library access',
      priceMonthly: 1999,
    });

    const sub = await Subscription.create({
      user: studentArrived._id,
      membership: membership._id,
      startDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      status: SUBSCRIPTION_STATUS.ACTIVE,
    });

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const [arrivedBooking, expectedBooking, noShowBooking] = await Booking.create([
      {
        user: studentArrived._id,
        space: space._id,
        seat: seat1._id,
        startTime: new Date(startOfToday.getTime() + 60 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 4 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: studentExpected._id,
        space: space._id,
        seat: seat2._id,
        startTime: new Date(startOfToday.getTime() + 8 * 60 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 10 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: studentNoShow._id,
        space: space._id,
        startTime: new Date(startOfToday.getTime() + 30 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 90 * 60 * 1000),
        status: BOOKING_STATUS.NO_SHOW,
      },
      // Cancelled today should be excluded from arrivals
      {
        user: studentNoShow._id,
        space: space._id,
        startTime: new Date(startOfToday.getTime() + 2 * 60 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 3 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CANCELLED,
      },
    ]);

    const checkInTimestamp = new Date(startOfToday.getTime() + 65 * 60 * 1000);
    await AuditLog.create({
      actor: studentArrived._id,
      action: 'BOOKING_CHECK_IN',
      resource: 'Booking',
      resourceId: arrivedBooking._id.toString(),
      createdAt: checkInTimestamp,
    });

    // STUDENT role remains forbidden
    const forbiddenRes = await request(app)
      .get('/api/v1/operations/today?arrivalStatus=ARRIVED')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Invalid arrivalStatus rejected
    const badFilterRes = await request(app)
      .get('/api/v1/operations/today?arrivalStatus=INVALID')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badFilterRes.status).toBe(400);

    // Unfiltered ALL arrivals
    const allRes = await request(app)
      .get('/api/v1/operations/today')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(allRes.status).toBe(200);
    expect(allRes.body.data.arrivals.counts).toEqual({
      totalExpected: 3,
      arrived: 1,
      pending: 1,
      noShow: 1,
    });
    expect(allRes.body.data.arrivals.items).toHaveLength(3);

    const arrivedItem = allRes.body.data.arrivals.items.find(
      (i: { id: string }) => i.id === arrivedBooking._id.toString()
    );
    expect(arrivedItem).toMatchObject({
      bookingReference: `BK-${arrivedBooking._id.toString().slice(-6).toUpperCase()}`,
      studentName: 'Aarav Sharma',
      membershipId: `MEM-${sub._id.toString().slice(-6).toUpperCase()}`,
      seatNumber: 'A01',
      arrivalStatus: 'ARRIVED',
      bookingStatus: BOOKING_STATUS.CHECKED_IN,
      actualArrivalTime: checkInTimestamp.toISOString(),
    });

    // Filter EXPECTED
    const expectedRes = await request(app)
      .get('/api/v1/operations/today?arrivalStatus=EXPECTED')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(expectedRes.status).toBe(200);
    expect(expectedRes.body.data.arrivals.filter).toBe('EXPECTED');
    expect(expectedRes.body.data.arrivals.counts).toEqual({
      totalExpected: 3,
      arrived: 1,
      pending: 1,
      noShow: 1,
    });
    expect(expectedRes.body.data.arrivals.items).toHaveLength(1);
    expect(expectedRes.body.data.arrivals.items[0]).toMatchObject({
      id: expectedBooking._id.toString(),
      studentName: 'Diya Patel',
      membershipId: null,
      seatNumber: 'A02',
      actualArrivalTime: null,
      arrivalStatus: 'EXPECTED',
    });

    // Filter NO_SHOW
    const noShowRes = await request(app)
      .get('/api/v1/operations/today?arrivalStatus=NO_SHOW')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(noShowRes.status).toBe(200);
    expect(noShowRes.body.data.arrivals.items).toHaveLength(1);
    expect(noShowRes.body.data.arrivals.items[0]).toMatchObject({
      id: noShowBooking._id.toString(),
      studentName: 'Rohan Das',
      seatNumber: null,
      actualArrivalTime: null,
      arrivalStatus: 'NO_SHOW',
    });

    // Ensure no financial info leaked
    const serialized = JSON.stringify(allRes.body.data);
    expect(serialized).not.toContain('priceMonthly');
    expect(serialized).not.toContain('1999');
  });
});

describe('GET /api/v1/operations/occupancy', () => {
  it('enforces staff and manager permissions and returns empty occupancy when unconfigured', async () => {
    const unauthRes = await request(app).get('/api/v1/operations/occupancy');
    expect(unauthRes.status).toBe(401);

    const [{ token: studentToken }, { token: staffToken }, { token: managerToken }] =
      await Promise.all([
        createUserWithToken(ROLES.STUDENT, 'student@studyclub.in', 'Student Member'),
        createUserWithToken(ROLES.STAFF, 'staff@studyclub.in', 'Desk Staff'),
        createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Floor Manager'),
      ]);

    const studentRes = await request(app)
      .get('/api/v1/operations/occupancy')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);

    const staffRes = await request(app)
      .get('/api/v1/operations/occupancy')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.data.overall).toEqual({
      totalSeats: 0,
      occupiedSeats: 0,
      availableSeats: 0,
      blockedSeats: 0,
      reservedSeats: 0,
      operationalSeats: 0,
      activeCheckIns: 0,
      activeBookings: 0,
      occupancyPercentage: 0,
    });
    expect(staffRes.body.data.workspaces).toEqual([]);

    const managerRes = await request(app)
      .get('/api/v1/operations/occupancy')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(managerRes.status).toBe(200);
  });

  it('calculates workspace-wise and overall occupancy from seats, bookings, and active check-ins', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Ananya Rao'
    );

    const [readingHall, coworking, inactiveRoom] = await Space.create([
      {
        name: 'Silent Reading Hall',
        slug: 'silent-reading-hall',
        category: SPACE_CATEGORIES.READING_LIBRARY,
        description: 'Quiet study hall',
        capacity: 10,
        hourlyRate: 300,
        floor: '1st Floor',
        isActive: true,
      },
      {
        name: 'Open Coworking Commons',
        slug: 'open-coworking-commons',
        category: SPACE_CATEGORIES.COWORKING_DESK,
        description: 'Open workspace',
        capacity: 10,
        hourlyRate: 400,
        floor: 'Ground Floor',
        isActive: true,
      },
      {
        name: 'Closed Wing',
        slug: 'closed-wing',
        category: SPACE_CATEGORIES.MEETING_POD,
        description: 'Inactive space',
        capacity: 8,
        floor: '3rd Floor',
        isActive: false,
      },
    ]);

    const [rhSeat1, rhSeat2, _rhSeat3, _rhSeat4, _rhSeat5] = await Seat.create([
      { space: readingHall._id, seatCode: 'R1', status: SEAT_STATUS.OCCUPIED },
      { space: readingHall._id, seatCode: 'R2', status: SEAT_STATUS.AVAILABLE },
      { space: readingHall._id, seatCode: 'R3', status: SEAT_STATUS.AVAILABLE },
      { space: readingHall._id, seatCode: 'R4', status: SEAT_STATUS.RESERVED },
      { space: readingHall._id, seatCode: 'R5', status: SEAT_STATUS.MAINTENANCE },
    ]);

    // Inactive space seat should be ignored
    await Seat.create({
      space: inactiveRoom._id,
      seatCode: 'X1',
      status: SEAT_STATUS.AVAILABLE,
    });

    const now = new Date();
    await Booking.create([
      // Checked-in on R2 (explicitly AVAILABLE in Seat doc -> counted as occupied via check-in)
      {
        user: student._id,
        space: readingHall._id,
        seat: rhSeat2._id,
        startTime: new Date(now.getTime() - 30 * 60 * 1000),
        endTime: new Date(now.getTime() + 90 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      // Checked-in on R1 (already OCCUPIED -> not double counted)
      {
        user: student._id,
        space: readingHall._id,
        seat: rhSeat1._id,
        startTime: new Date(now.getTime() - 20 * 60 * 1000),
        endTime: new Date(now.getTime() + 90 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      // Current-window CONFIRMED booking in readingHall
      {
        user: student._id,
        space: readingHall._id,
        startTime: new Date(now.getTime() - 10 * 60 * 1000),
        endTime: new Date(now.getTime() + 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
      // Checked-in in coworking (no Seat docs -> falls back to Space.capacity = 10)
      {
        user: student._id,
        space: coworking._id,
        startTime: new Date(now.getTime() - 15 * 60 * 1000),
        endTime: new Date(now.getTime() + 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
    ]);

    const res = await request(app)
      .get('/api/v1/operations/occupancy')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    // readingHall: 5 total, 1 blocked (R5), 4 operational, 2 occupied (R1 + R2), 1 available (R3), 1 reserved (R4) -> 50%
    // coworking: 10 total (capacity), 0 blocked, 10 operational, 1 occupied, 9 available -> 10%
    // overall: 15 total, 1 blocked, 14 operational, 3 occupied, 10 available, 1 reserved -> round(3/14*100) = 21%
    expect(res.body.data.overall).toEqual({
      totalSeats: 15,
      occupiedSeats: 3,
      availableSeats: 10,
      blockedSeats: 1,
      reservedSeats: 1,
      operationalSeats: 14,
      activeCheckIns: 3,
      activeBookings: 4,
      occupancyPercentage: 21,
    });

    expect(res.body.data.workspaces).toHaveLength(2);
    const rhWorkspace = res.body.data.workspaces.find(
      (w: { name: string }) => w.name === 'Silent Reading Hall'
    );
    const cwWorkspace = res.body.data.workspaces.find(
      (w: { name: string }) => w.name === 'Open Coworking Commons'
    );

    expect(rhWorkspace).toMatchObject({
      totalSeats: 5,
      occupiedSeats: 2,
      availableSeats: 1,
      blockedSeats: 1,
      reservedSeats: 1,
      activeCheckIns: 2,
      activeBookings: 3,
      occupancyPercentage: 50,
    });
    expect(cwWorkspace).toMatchObject({
      totalSeats: 10,
      occupiedSeats: 1,
      availableSeats: 9,
      blockedSeats: 0,
      activeCheckIns: 1,
      activeBookings: 1,
      occupancyPercentage: 10,
    });

    const serialized = JSON.stringify(res.body.data);
    expect(serialized).not.toContain('hourlyRate');
    expect(serialized).not.toContain('300');
  });
});

describe('GET /api/v1/operations/bookings – Booking Reference Search', () => {
  it('enforces permissions, validates/sanitizes reference input, and enforces workspace scope', async () => {
    const unauthRes = await request(app).get('/api/v1/operations/bookings?reference=BK-123456');
    expect(unauthRes.status).toBe(401);

    const [
      { token: studentToken, user: student },
      { token: staffToken },
      { token: managerToken },
    ] = await Promise.all([
      createUserWithToken(ROLES.STUDENT, 'student@studyclub.in', 'Aarav Sharma'),
      createUserWithToken(ROLES.STAFF, 'staff@studyclub.in', 'Desk Staff'),
      createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Floor Manager'),
    ]);

    const studentRes = await request(app)
      .get('/api/v1/operations/bookings?reference=BK-123456')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);

    // Reject unsafe or malformed search query
    const invalidCharsRes = await request(app)
      .get('/api/v1/operations/bookings?reference=$ne.*')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invalidCharsRes.status).toBe(400);

    const invalidWorkspaceRes = await request(app)
      .get('/api/v1/operations/bookings?reference=BK-123456&workspaceId=not-an-id')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(invalidWorkspaceRes.status).toBe(400);

    const [activeSpaceA, activeSpaceB, inactiveSpace] = await Space.create([
      {
        name: 'Silent Reading Hall',
        slug: 'silent-reading-hall',
        category: SPACE_CATEGORIES.READING_LIBRARY,
        description: 'Reading hall',
        capacity: 20,
        hourlyRate: 250,
        floor: '1st Floor',
        isActive: true,
      },
      {
        name: 'Innovation Lab',
        slug: 'innovation-lab',
        category: SPACE_CATEGORIES.INNOVATION_LAB,
        description: 'Lab pods',
        capacity: 10,
        floor: '2nd Floor',
        isActive: true,
      },
      {
        name: 'Archived Wing',
        slug: 'archived-wing',
        category: SPACE_CATEGORIES.MEETING_POD,
        description: 'Inactive space',
        capacity: 5,
        floor: '3rd Floor',
        isActive: false,
      },
    ]);

    const seat = await Seat.create({
      space: activeSpaceA._id,
      seatCode: 'B09',
      status: SEAT_STATUS.OCCUPIED,
    });

    const now = new Date();
    const [activeBooking, inactiveBooking] = await Booking.create([
      {
        user: student._id,
        space: activeSpaceA._id,
        seat: seat._id,
        startTime: new Date(now.getTime() - 60 * 60 * 1000),
        endTime: new Date(now.getTime() + 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
        notes: 'Sensitive staff note',
      },
      {
        user: student._id,
        space: inactiveSpace._id,
        startTime: new Date(now.getTime() + 60 * 60 * 1000),
        endTime: new Date(now.getTime() + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    const expectedRef = `BK-${activeBooking._id.toString().slice(-6).toUpperCase()}`;
    const lowercaseRef = expectedRef.toLowerCase();

    // Case-insensitive search matches active booking
    const searchRes = await request(app)
      .get(`/api/v1/operations/bookings?reference=${lowercaseRef}`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.total).toBe(1);
    expect(searchRes.body.data.bookings[0]).toMatchObject({
      id: activeBooking._id.toString(),
      bookingReference: expectedRef,
      studentName: 'Aarav Sharma',
      workspace: 'Silent Reading Hall',
      seatNumber: 'B09',
      status: BOOKING_STATUS.CHECKED_IN,
    });

    // Does not expose sensitive student or financial info
    const serialized = JSON.stringify(searchRes.body.data);
    expect(serialized).not.toContain('student@studyclub.in');
    expect(serialized).not.toContain('hourlyRate');
    expect(serialized).not.toContain('Sensitive staff note');

    // Workspace scope excludes bookings in inactive spaces
    const inactiveRef = `BK-${inactiveBooking._id.toString().slice(-6).toUpperCase()}`;
    const inactiveSearchRes = await request(app)
      .get(`/api/v1/operations/bookings?reference=${inactiveRef}`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(inactiveSearchRes.status).toBe(200);
    expect(inactiveSearchRes.body.data.total).toBe(0);
    expect(inactiveSearchRes.body.data.bookings).toEqual([]);

    // Explicit workspaceId scope excludes booking in a different active space
    const wrongWorkspaceRes = await request(app)
      .get(
        `/api/v1/operations/bookings?reference=${expectedRef}&workspaceId=${activeSpaceB._id.toString()}`
      )
      .set('Authorization', `Bearer ${managerToken}`);

    expect(wrongWorkspaceRes.status).toBe(200);
    expect(wrongWorkspaceRes.body.data.total).toBe(0);
  });
});

describe('GET /api/v1/operations/members – Student & Membership Search', () => {
  it('enforces permissions, validates query params, and restricts records to active students', async () => {
    const unauthRes = await request(app).get('/api/v1/operations/members?q=Aarav');
    expect(unauthRes.status).toBe(401);

    const [
      { token: studentToken },
      { token: staffToken },
      { token: managerToken },
    ] = await Promise.all([
      createUserWithToken(ROLES.STUDENT, 'student@studyclub.in', 'Aarav Sharma'),
      createUserWithToken(ROLES.STAFF, 'staff@studyclub.in', 'Aarav Staff'),
      createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Aarav Manager'),
    ]);

    await User.create({
      fullName: 'Aarav Inactive',
      email: 'inactive.aarav@studyclub.in',
      password: 'Password123!',
      role: ROLES.STUDENT,
      isActive: false,
    });

    const studentRes = await request(app)
      .get('/api/v1/operations/members?q=Aarav')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);

    const badQueryRes = await request(app)
      .get('/api/v1/operations/members?q=$ne')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badQueryRes.status).toBe(400);

    // Search "Aarav" returns ONLY active STUDENT (excludes STAFF, MANAGER, and inactive STUDENT)
    const searchRes = await request(app)
      .get('/api/v1/operations/members?q=Aarav')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.pagination.total).toBe(1);
    expect(searchRes.body.data.members).toHaveLength(1);
    expect(searchRes.body.data.members[0].studentName).toBe('Aarav Sharma');
    expect(searchRes.body.data.members[0].email).toBe('student@studyclub.in');
  });

  it('searches by membership ID, student name, and email with pagination and omits sensitive data', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );

    const [studentOne, studentTwo, studentThree] = await User.create([
      {
        fullName: 'Ananya Rao',
        email: 'ananya.rao@studyclub.in',
        password: 'Password123!',
        phone: '9999999999',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Ananya Kapoor',
        email: 'ananya.k@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Kabir Mehta',
        email: 'kabir@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
    ]);

    const membership = await Membership.create({
      name: 'Focus Elite',
      slug: 'focus-elite',
      tagline: 'Premium membership',
      description: '24/7 access',
      priceMonthly: 2999,
    });

    const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const subOne = await Subscription.create({
      user: studentOne._id,
      membership: membership._id,
      startDate: new Date(),
      endDate: validUntil,
      status: SUBSCRIPTION_STATUS.ACTIVE,
    });

    const [activeSpace, inactiveSpace] = await Space.create([
      {
        name: 'Silent Reading Hall',
        slug: 'silent-reading-hall',
        category: SPACE_CATEGORIES.READING_LIBRARY,
        description: 'Quiet hall',
        capacity: 20,
        hourlyRate: 300,
        floor: '1st Floor',
        isActive: true,
      },
      {
        name: 'Closed Pod',
        slug: 'closed-pod',
        category: SPACE_CATEGORIES.MEETING_POD,
        description: 'Inactive pod',
        capacity: 4,
        isActive: false,
      },
    ]);

    const seat = await Seat.create({
      space: activeSpace._id,
      seatCode: 'C12',
      status: SEAT_STATUS.AVAILABLE,
    });

    const now = new Date();
    const activeBooking = await Booking.create({
      user: studentOne._id,
      space: activeSpace._id,
      seat: seat._id,
      startTime: new Date(now.getTime() + 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      status: BOOKING_STATUS.CONFIRMED,
    });

    // Inactive space booking should not be included
    await Booking.create({
      user: studentOne._id,
      space: inactiveSpace._id,
      startTime: new Date(now.getTime() + 3 * 60 * 60 * 1000),
      endTime: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      status: BOOKING_STATUS.CONFIRMED,
    });

    // 1. Search by membership ID (case-insensitive)
    const expectedMemId = `MEM-${subOne._id.toString().slice(-6).toUpperCase()}`;
    const byMemRes = await request(app)
      .get(`/api/v1/operations/members?q=${expectedMemId.toLowerCase()}`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(byMemRes.status).toBe(200);
    expect(byMemRes.body.data.members).toHaveLength(1);
    expect(byMemRes.body.data.members[0]).toMatchObject({
      id: studentOne._id.toString(),
      studentName: 'Ananya Rao',
      email: 'ananya.rao@studyclub.in',
      membershipId: expectedMemId,
      membershipPlan: 'Focus Elite',
      membershipStatus: SUBSCRIPTION_STATUS.ACTIVE,
      validUntil: validUntil.toISOString(),
    });
    expect(byMemRes.body.data.members[0].bookings).toHaveLength(1);
    expect(byMemRes.body.data.members[0].bookings[0]).toMatchObject({
      bookingReference: `BK-${activeBooking._id.toString().slice(-6).toUpperCase()}`,
      workspace: 'Silent Reading Hall',
      seatNumber: 'C12',
      status: BOOKING_STATUS.CONFIRMED,
    });

    // Ensure no passwords, phone, or financial info leaked
    const serialized = JSON.stringify(byMemRes.body.data);
    expect(serialized).not.toContain('9999999999');
    expect(serialized).not.toContain('2999');
    expect(serialized).not.toContain('priceMonthly');
    expect(serialized).not.toContain('password');

    // 2. Search by email
    const byEmailRes = await request(app)
      .get(`/api/v1/operations/members?q=${encodeURIComponent(studentThree.email)}`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(byEmailRes.status).toBe(200);
    expect(byEmailRes.body.data.members).toHaveLength(1);
    expect(byEmailRes.body.data.members[0].studentName).toBe('Kabir Mehta');

    // 3. Search by name with pagination (Ananya Kapoor, Ananya Rao -> limit=1)
    const page1Res = await request(app)
      .get('/api/v1/operations/members?q=Ananya&page=1&limit=1')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(page1Res.status).toBe(200);
    expect(page1Res.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });
    expect(page1Res.body.data.members).toHaveLength(1);
    expect(page1Res.body.data.members[0].studentName).toBe(studentTwo.fullName);

    const page2Res = await request(app)
      .get('/api/v1/operations/members?q=Ananya&page=2&limit=1')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(page2Res.status).toBe(200);
    expect(page2Res.body.data.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasNextPage: false,
      hasPrevPage: true,
    });
    expect(page2Res.body.data.members).toHaveLength(1);
    expect(page2Res.body.data.members[0].studentName).toBe(studentOne.fullName);
  });
});

describe('GET /api/v1/operations/members/:memberId/verify – Membership Eligibility Verification', () => {
  it('enforces staff/manager permissions, validates memberId, and restricts to student accounts', async () => {
    const { token: studentToken, user: studentUser } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Aarav Sharma'
    );
    const { token: staffToken, user: staffUser } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );

    const unauthRes = await request(app).get(
      `/api/v1/operations/members/${studentUser._id.toString()}/verify`
    );
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(`/api/v1/operations/members/${studentUser._id.toString()}/verify`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    const badIdRes = await request(app)
      .get('/api/v1/operations/members/not-valid-id/verify')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badIdRes.status).toBe(400);

    // Non-student target should not be exposed as verifiable student
    const nonStudentRes = await request(app)
      .get(`/api/v1/operations/members/${staffUser._id.toString()}/verify`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(nonStudentRes.status).toBe(404);
  });

  it('verifies valid, expired, inactive, future-activation, and missing memberships accurately', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );

    const [activePlan, inactivePlan] = await Membership.create([
      {
        name: 'Scholar Monthly',
        slug: 'scholar-monthly',
        tagline: 'Full access',
        description: 'Library & coworking',
        priceMonthly: 1999,
        accessHours: '7:00 AM – 10:00 PM',
        status: MEMBERSHIP_STATUS.ACTIVE,
      },
      {
        name: 'Legacy Plan',
        slug: 'legacy-plan',
        tagline: 'Retired',
        description: 'Archived tier',
        priceMonthly: 999,
        status: MEMBERSHIP_STATUS.INACTIVE,
      },
    ]);

    const [
      validStudent,
      expiredDateStudent,
      futureActivationStudent,
      inactivePlanStudent,
      inactiveAccountStudent,
      missingMembershipStudent,
    ] = await User.create([
      {
        fullName: 'Valid Student',
        email: 'valid@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Expired Date Student',
        email: 'expired@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Future Activation Student',
        email: 'future@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Inactive Plan Student',
        email: 'inactiveplan@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Inactive Account Student',
        email: 'inactiveuser@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: false,
      },
      {
        fullName: 'Missing Membership Student',
        email: 'missing@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
    ]);

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const validSub = await Subscription.create({
      user: validStudent._id,
      membership: activePlan._id,
      startDate: new Date(now - 5 * day),
      endDate: new Date(now + 25 * day),
      status: SUBSCRIPTION_STATUS.ACTIVE,
    });

    await Subscription.create([
      // Past endDate even while status is still ACTIVE -> EXPIRED & Ineligible
      {
        user: expiredDateStudent._id,
        membership: activePlan._id,
        startDate: new Date(now - 40 * day),
        endDate: new Date(now - 2 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      // Future startDate -> Ineligible
      {
        user: futureActivationStudent._id,
        membership: activePlan._id,
        startDate: new Date(now + 3 * day),
        endDate: new Date(now + 33 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      // Inactive plan -> Ineligible
      {
        user: inactivePlanStudent._id,
        membership: inactivePlan._id,
        startDate: new Date(now - 5 * day),
        endDate: new Date(now + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      // Inactive student account -> Ineligible
      {
        user: inactiveAccountStudent._id,
        membership: activePlan._id,
        startDate: new Date(now - 5 * day),
        endDate: new Date(now + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
    ]);

    // 1. Valid membership
    const validRes = await request(app)
      .get(`/api/v1/operations/members/${validStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(validRes.status).toBe(200);
    expect(validRes.body.data).toMatchObject({
      memberId: validStudent._id.toString(),
      studentName: 'Valid Student',
      membershipId: `MEM-${validSub._id.toString().slice(-6).toUpperCase()}`,
      membershipPlan: 'Scholar Monthly',
      accessHours: '7:00 AM – 10:00 PM',
      currentStatus: SUBSCRIPTION_STATUS.ACTIVE,
      eligible: true,
      reason: null,
    });

    // Ensure no payment/pricing fields leaked
    const serialized = JSON.stringify(validRes.body.data);
    expect(serialized).not.toContain('1999');
    expect(serialized).not.toContain('priceMonthly');

    // 2. Expired membership
    const expiredRes = await request(app)
      .get(`/api/v1/operations/members/${expiredDateStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(expiredRes.status).toBe(200);
    expect(expiredRes.body.data).toMatchObject({
      eligible: false,
      currentStatus: SUBSCRIPTION_STATUS.EXPIRED,
      reason: 'Membership validity period has expired.',
    });

    // 3. Future activation date
    const futureRes = await request(app)
      .get(`/api/v1/operations/members/${futureActivationStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(futureRes.status).toBe(200);
    expect(futureRes.body.data).toMatchObject({
      eligible: false,
      reason: 'Membership activation date has not started yet.',
    });

    // 4. Inactive membership plan
    const inactivePlanRes = await request(app)
      .get(`/api/v1/operations/members/${inactivePlanStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(inactivePlanRes.status).toBe(200);
    expect(inactivePlanRes.body.data).toMatchObject({
      eligible: false,
      reason: 'Associated membership plan is inactive or unavailable.',
    });

    // 5. Inactive student account
    const inactiveUserRes = await request(app)
      .get(`/api/v1/operations/members/${inactiveAccountStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(inactiveUserRes.status).toBe(200);
    expect(inactiveUserRes.body.data).toMatchObject({
      eligible: false,
      currentStatus: 'INACTIVE_ACCOUNT',
      reason: 'Student account is inactive.',
    });

    // 6. Missing membership
    const missingRes = await request(app)
      .get(`/api/v1/operations/members/${missingMembershipStudent._id.toString()}/verify`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body.data).toMatchObject({
      eligible: false,
      membershipId: null,
      membershipPlan: null,
      currentStatus: 'MISSING',
      reason: 'No membership subscription found for this student.',
    });
  });
});

describe('GET /api/v1/operations/bookings/:bookingId/verify – Booking Eligibility Verification', () => {
  it('enforces permissions and validates bookingId param', async () => {
    const { token: studentToken, user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Aarav Sharma'
    );
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      floor: '1st Floor',
      isActive: true,
    });

    const booking = await Booking.create({
      user: student._id,
      space: space._id,
      startTime: new Date(Date.now() + 30 * 60 * 1000),
      endTime: new Date(Date.now() + 90 * 60 * 1000),
      status: BOOKING_STATUS.CONFIRMED,
    });

    const unauthRes = await request(app).get(
      `/api/v1/operations/bookings/${booking._id.toString()}/verify`
    );
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(`/api/v1/operations/bookings/${booking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    const badIdRes = await request(app)
      .get('/api/v1/operations/bookings/invalid-id/verify')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badIdRes.status).toBe(400);

    const missingBookingRes = await request(app)
      .get(`/api/v1/operations/bookings/${new mongoose.Types.ObjectId().toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(missingBookingRes.status).toBe(404);
  });

  it('verifies eligible bookings and detects cancelled, expired, checked-in, future-date, seat, workspace, and membership failures', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );

    const [eligibleStudent, ineligibleStudent] = await User.create([
      {
        fullName: 'Eligible Student',
        email: 'eligible@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Expired Member Student',
        email: 'ineligible@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
    ]);

    const plan = await Membership.create({
      name: 'Scholar Monthly',
      slug: 'scholar-monthly',
      tagline: 'Full access',
      description: 'Reading & Coworking',
      priceMonthly: 1999,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });

    const nowMs = Date.now();
    const day = 24 * 60 * 60 * 1000;

    await Subscription.create([
      {
        user: eligibleStudent._id,
        membership: plan._id,
        startDate: new Date(nowMs - 5 * day),
        endDate: new Date(nowMs + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      {
        user: ineligibleStudent._id,
        membership: plan._id,
        startDate: new Date(nowMs - 30 * day),
        endDate: new Date(nowMs - 1 * day),
        status: SUBSCRIPTION_STATUS.EXPIRED,
      },
    ]);

    const [activeSpace, inactiveSpace] = await Space.create([
      {
        name: 'Silent Reading Hall',
        slug: 'silent-reading-hall',
        category: SPACE_CATEGORIES.READING_LIBRARY,
        description: 'Quiet hall',
        capacity: 10,
        hourlyRate: 250,
        floor: '1st Floor',
        isActive: true,
      },
      {
        name: 'Closed Lab',
        slug: 'closed-lab',
        category: SPACE_CATEGORIES.INNOVATION_LAB,
        description: 'Inactive space',
        capacity: 5,
        isActive: false,
      },
    ]);

    const [availableSeat, maintenanceSeat, checkedInSeat] = await Seat.create([
      { space: activeSpace._id, seatCode: 'A01', status: SEAT_STATUS.AVAILABLE },
      { space: activeSpace._id, seatCode: 'A02', status: SEAT_STATUS.MAINTENANCE },
      { space: activeSpace._id, seatCode: 'A03', status: SEAT_STATUS.OCCUPIED },
    ]);

    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 0, 0);

    const validStart = new Date(
      Math.min(nowMs + 15 * 60 * 1000, endOfToday.getTime() - 2 * 60 * 1000)
    );
    const validEnd = new Date(validStart.getTime() + 60 * 1000);

    const [
      eligibleBooking,
      cancelledBooking,
      expiredBooking,
      checkedInBooking,
      futureDateBooking,
      blockedSeatAndExpiredMemberBooking,
      inactiveWorkspaceBooking,
    ] = await Booking.create([
      {
        user: eligibleStudent._id,
        space: activeSpace._id,
        seat: availableSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: eligibleStudent._id,
        space: activeSpace._id,
        seat: availableSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CANCELLED,
      },
      {
        user: eligibleStudent._id,
        space: activeSpace._id,
        seat: availableSeat._id,
        startTime: new Date(nowMs - 3 * 60 * 60 * 1000),
        endTime: new Date(nowMs - 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: eligibleStudent._id,
        space: activeSpace._id,
        seat: checkedInSeat._id,
        startTime: new Date(nowMs - 20 * 60 * 1000),
        endTime: new Date(nowMs + 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: eligibleStudent._id,
        space: activeSpace._id,
        seat: availableSeat._id,
        startTime: new Date(startOfToday.getTime() + 30 * 60 * 60 * 1000),
        endTime: new Date(startOfToday.getTime() + 32 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: ineligibleStudent._id,
        space: activeSpace._id,
        seat: maintenanceSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: eligibleStudent._id,
        space: inactiveSpace._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    // 1. Eligible booking
    const eligibleRes = await request(app)
      .get(`/api/v1/operations/bookings/${eligibleBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(eligibleRes.status).toBe(200);
    expect(eligibleRes.body.data).toMatchObject({
      bookingId: eligibleBooking._id.toString(),
      bookingReference: `BK-${eligibleBooking._id.toString().slice(-6).toUpperCase()}`,
      studentName: 'Eligible Student',
      workspace: 'Silent Reading Hall',
      seatNumber: 'A01',
      bookingStatus: BOOKING_STATUS.CONFIRMED,
      eligible: true,
      reasons: [],
      reason: null,
      checks: {
        bookingStatusValid: true,
        withinArrivalWindow: true,
        membershipEligible: true,
        workspaceAvailable: true,
        seatAvailable: true,
      },
    });
    expect(JSON.stringify(eligibleRes.body.data)).not.toContain('1999');
    expect(JSON.stringify(eligibleRes.body.data)).not.toContain('250');

    // Verify booking was NOT mutated (no check-in performed)
    const unchangedBooking = await Booking.findById(eligibleBooking._id).lean();
    expect(unchangedBooking?.status).toBe(BOOKING_STATUS.CONFIRMED);

    // 2. Cancelled booking
    const cancelledRes = await request(app)
      .get(`/api/v1/operations/bookings/${cancelledBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(cancelledRes.status).toBe(200);
    expect(cancelledRes.body.data.eligible).toBe(false);
    expect(cancelledRes.body.data.reasons).toContain('Booking has been cancelled.');

    // 3. Expired booking
    const expiredRes = await request(app)
      .get(`/api/v1/operations/bookings/${expiredBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(expiredRes.status).toBe(200);
    expect(expiredRes.body.data.eligible).toBe(false);
    expect(expiredRes.body.data.reasons).toContain('Booking slot has expired.');

    // 4. Already checked-in booking
    const checkedInRes = await request(app)
      .get(`/api/v1/operations/bookings/${checkedInBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(checkedInRes.status).toBe(200);
    expect(checkedInRes.body.data.eligible).toBe(false);
    expect(checkedInRes.body.data.reasons).toContain(
      'Student is already checked in for this booking.'
    );

    // 5. Future date booking
    const futureRes = await request(app)
      .get(`/api/v1/operations/bookings/${futureDateBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(futureRes.status).toBe(200);
    expect(futureRes.body.data.eligible).toBe(false);
    expect(futureRes.body.data.reasons).toContain('Booking is scheduled for a future date.');

    // 6. Blocked seat + expired membership (combined reasons)
    const combinedRes = await request(app)
      .get(
        `/api/v1/operations/bookings/${blockedSeatAndExpiredMemberBooking._id.toString()}/verify`
      )
      .set('Authorization', `Bearer ${managerToken}`);
    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.data.eligible).toBe(false);
    expect(combinedRes.body.data.reasons).toContain('Membership subscription has expired.');
    expect(combinedRes.body.data.reasons).toContain(
      'Assigned seat is currently blocked for maintenance.'
    );

    // 7. Inactive workspace
    const inactiveWsRes = await request(app)
      .get(`/api/v1/operations/bookings/${inactiveWorkspaceBooking._id.toString()}/verify`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(inactiveWsRes.status).toBe(200);
    expect(inactiveWsRes.body.data.eligible).toBe(false);
    expect(inactiveWsRes.body.data.reasons).toContain(
      'Assigned workspace is inactive or unavailable.'
    );
  });
});

describe('POST /api/v1/check-ins – Student Check-In', () => {
  it('enforces staff/manager permissions and validates bookingId payload', async () => {
    const { token: studentToken, user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Aarav Sharma'
    );
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      isActive: true,
    });

    const booking = await Booking.create({
      user: student._id,
      space: space._id,
      startTime: new Date(Date.now() + 30 * 60 * 1000),
      endTime: new Date(Date.now() + 90 * 60 * 1000),
      status: BOOKING_STATUS.CONFIRMED,
    });

    const unauthRes = await request(app)
      .post('/api/v1/check-ins')
      .send({ bookingId: booking._id.toString() });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ bookingId: booking._id.toString() });
    expect(forbiddenRes.status).toBe(403);

    const invalidBodyRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ bookingId: 'not-an-id' });
    expect(invalidBodyRes.status).toBe(400);

    const missingBookingRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ bookingId: new mongoose.Types.ObjectId().toString() });
    expect(missingBookingRes.status).toBe(404);
  });

  it('checks in an eligible student booking, updates seat/arrival/occupancy, and blocks duplicates & ineligible bookings', async () => {
    const { token: staffToken, user: staffUser } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );

    const [eligibleStudent, expiredStudent] = await User.create([
      {
        fullName: 'Ananya Rao',
        email: 'ananya@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Rohan Das',
        email: 'rohan@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
    ]);

    const plan = await Membership.create({
      name: 'Scholar Monthly',
      slug: 'scholar-monthly',
      tagline: 'Full access',
      description: 'Library & coworking',
      priceMonthly: 1999,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });

    const nowMs = Date.now();
    const day = 24 * 60 * 60 * 1000;

    await Subscription.create([
      {
        user: eligibleStudent._id,
        membership: plan._id,
        startDate: new Date(nowMs - 5 * day),
        endDate: new Date(nowMs + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      {
        user: expiredStudent._id,
        membership: plan._id,
        startDate: new Date(nowMs - 30 * day),
        endDate: new Date(nowMs - 2 * day),
        status: SUBSCRIPTION_STATUS.EXPIRED,
      },
    ]);

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      floor: '1st Floor',
      isActive: true,
    });

    const [seat1, seat2, seat3] = await Seat.create([
      { space: space._id, seatCode: 'A01', status: SEAT_STATUS.AVAILABLE },
      { space: space._id, seatCode: 'A02', status: SEAT_STATUS.AVAILABLE },
      { space: space._id, seatCode: 'A03', status: SEAT_STATUS.AVAILABLE },
    ]);

    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 0, 0);

    const validStart = new Date(
      Math.min(nowMs + 15 * 60 * 1000, endOfToday.getTime() - 2 * 60 * 1000)
    );
    const validEnd = new Date(validStart.getTime() + 60 * 1000);

    const [primaryBooking, secondBookingSameStudent, ineligibleBooking] = await Booking.create([
      {
        user: eligibleStudent._id,
        space: space._id,
        seat: seat1._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: eligibleStudent._id,
        space: space._id,
        seat: seat2._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: expiredStudent._id,
        space: space._id,
        seat: seat3._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    // 1. Ineligible booking fails with 400 and does NOT mutate booking/seat or create CheckIn
    const ineligibleRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ bookingId: ineligibleBooking._id.toString() });

    expect(ineligibleRes.status).toBe(400);
    expect(ineligibleRes.body.success).toBe(false);
    expect(ineligibleRes.body.message).toBe('Membership subscription has expired.');

    const unchangedSeat3 = await Seat.findById(seat3._id).lean();
    expect(unchangedSeat3?.status).toBe(SEAT_STATUS.AVAILABLE);

    // 2. Successful check-in records staff ID, student ID, booking ID, seat ID, and timestamp
    const checkInRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        bookingId: primaryBooking._id.toString(),
        checkedInBy: new mongoose.Types.ObjectId().toString(), // ignored in favor of req.user.id
      });

    expect(checkInRes.status).toBe(201);
    expect(checkInRes.body.success).toBe(true);
    expect(checkInRes.body.data.checkIn).toMatchObject({
      studentId: eligibleStudent._id.toString(),
      bookingId: primaryBooking._id.toString(),
      bookingReference: `BK-${primaryBooking._id.toString().slice(-6).toUpperCase()}`,
      spaceId: space._id.toString(),
      seatId: seat1._id.toString(),
      checkedInBy: staffUser._id.toString(),
      status: CHECK_IN_STATUS.ACTIVE,
    });
    expect(checkInRes.body.data.checkIn.checkedInAt).toBeDefined();

    const [dbBooking, dbSeat1, dbCheckIn] = await Promise.all([
      Booking.findById(primaryBooking._id).lean(),
      Seat.findById(seat1._id).lean(),
      CheckIn.findOne({ booking: primaryBooking._id }).lean(),
    ]);

    expect(dbBooking?.status).toBe(BOOKING_STATUS.CHECKED_IN);
    expect(dbSeat1?.status).toBe(SEAT_STATUS.OCCUPIED);
    expect(dbCheckIn?.checkedInBy.toString()).toBe(staffUser._id.toString());

    // 3. Duplicate check-in for the same booking is rejected with 409
    const duplicateBookingRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ bookingId: primaryBooking._id.toString() });

    expect(duplicateBookingRes.status).toBe(409);

    // 4. Duplicate active check-in for the same student on another booking is rejected with 409
    const duplicateStudentRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ bookingId: secondBookingSameStudent._id.toString() });

    expect(duplicateStudentRes.status).toBe(409);
    expect(duplicateStudentRes.body.message).toBe('Student already has an active check-in.');

    // 5. Today overview & occupancy reflect the check-in
    const [todayRes, occupancyRes] = await Promise.all([
      request(app)
        .get('/api/v1/operations/today')
        .set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .get('/api/v1/operations/occupancy')
        .set('Authorization', `Bearer ${staffToken}`),
    ]);

    expect(todayRes.status).toBe(200);
    expect(todayRes.body.data.summary.activeCheckIns).toBe(1);
    expect(todayRes.body.data.summary.todayArrivals).toBe(1);

    const arrivedRow = todayRes.body.data.arrivals.items.find(
      (i: { id: string }) => i.id === primaryBooking._id.toString()
    );
    expect(arrivedRow).toMatchObject({
      arrivalStatus: 'ARRIVED',
      bookingStatus: BOOKING_STATUS.CHECKED_IN,
      actualArrivalTime: checkInRes.body.data.checkIn.checkedInAt,
    });

    expect(occupancyRes.status).toBe(200);
    expect(occupancyRes.body.data.overall).toMatchObject({
      totalSeats: 3,
      occupiedSeats: 1,
      availableSeats: 2,
      activeCheckIns: 1,
      occupancyPercentage: 33,
    });
  });

  it('prevents conflicting active seat occupancy and handles concurrent check-in requests safely with HTTP 409', async () => {
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );

    const [studentA, studentB] = await User.create([
      {
        fullName: 'Student Alpha',
        email: 'alpha@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
      {
        fullName: 'Student Beta',
        email: 'beta@studyclub.in',
        password: 'Password123!',
        role: ROLES.STUDENT,
        isActive: true,
      },
    ]);

    const plan = await Membership.create({
      name: 'Scholar Monthly',
      slug: 'scholar-monthly',
      tagline: 'Full access',
      description: 'Library & coworking',
      priceMonthly: 1999,
      status: MEMBERSHIP_STATUS.ACTIVE,
    });

    const nowMs = Date.now();
    const day = 24 * 60 * 60 * 1000;
    await Subscription.create([
      {
        user: studentA._id,
        membership: plan._id,
        startDate: new Date(nowMs - 5 * day),
        endDate: new Date(nowMs + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
      {
        user: studentB._id,
        membership: plan._id,
        startDate: new Date(nowMs - 5 * day),
        endDate: new Date(nowMs + 25 * day),
        status: SUBSCRIPTION_STATUS.ACTIVE,
      },
    ]);

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      isActive: true,
    });

    const [sharedSeat, extraSeat] = await Seat.create([
      { space: space._id, seatCode: 'S01', status: SEAT_STATUS.AVAILABLE },
      { space: space._id, seatCode: 'S02', status: SEAT_STATUS.AVAILABLE },
    ]);

    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 0, 0);

    const validStart = new Date(
      Math.min(nowMs + 10 * 60 * 1000, endOfToday.getTime() - 2 * 60 * 1000)
    );
    const validEnd = new Date(validStart.getTime() + 60 * 1000);

    const [bookingA1, bookingA2, bookingBSharedSeat] = await Booking.create([
      {
        user: studentA._id,
        space: space._id,
        seat: sharedSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: studentA._id,
        space: space._id,
        seat: extraSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        user: studentB._id,
        space: space._id,
        seat: sharedSeat._id,
        startTime: validStart,
        endTime: validEnd,
        status: BOOKING_STATUS.CONFIRMED,
      },
    ]);

    // 1. Concurrent check-in attempts on the SAME booking -> exactly one 201 and one 409
    const sameBookingResults = await Promise.all([
      request(app)
        .post('/api/v1/check-ins')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ bookingId: bookingA1._id.toString() }),
      request(app)
        .post('/api/v1/check-ins')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ bookingId: bookingA1._id.toString() }),
    ]);

    const sameBookingStatuses = sameBookingResults.map((r) => r.status).sort();
    expect(sameBookingStatuses).toEqual([201, 409]);
    expect(await CheckIn.countDocuments({ booking: bookingA1._id })).toBe(1);

    // 2. Different student booking targeting the SAME occupied seat -> 409 Conflict
    const seatConflictRes = await request(app)
      .post('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ bookingId: bookingBSharedSeat._id.toString() });

    expect(seatConflictRes.status).toBe(409);
    expect(seatConflictRes.body.message).toBe(
      'Assigned seat is already occupied by an active check-in.'
    );
    const unchangedB = await Booking.findById(bookingBSharedSeat._id).lean();
    expect(unchangedB?.status).toBe(BOOKING_STATUS.CONFIRMED);

    // 3. Concurrent check-ins for TWO different bookings of the SAME student (after clearing active state for fresh race)
    await Promise.all([
      CheckIn.deleteMany({}),
      Booking.updateMany({}, { $set: { status: BOOKING_STATUS.CONFIRMED } }),
      Seat.updateMany({}, { $set: { status: SEAT_STATUS.AVAILABLE } }),
    ]);

    const sameStudentResults = await Promise.all([
      request(app)
        .post('/api/v1/check-ins')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ bookingId: bookingA1._id.toString() }),
      request(app)
        .post('/api/v1/check-ins')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ bookingId: bookingA2._id.toString() }),
    ]);

    const sameStudentStatuses = sameStudentResults.map((r) => r.status).sort();
    expect(sameStudentStatuses).toEqual([201, 409]);
    expect(
      await CheckIn.countDocuments({ student: studentA._id, status: CHECK_IN_STATUS.ACTIVE })
    ).toBe(1);
    const activeCountA1 = (await Booking.findById(bookingA1._id).lean())?.status;
    const activeCountA2 = (await Booking.findById(bookingA2._id).lean())?.status;
    expect([activeCountA1, activeCountA2].sort()).toEqual([
      BOOKING_STATUS.CHECKED_IN,
      BOOKING_STATUS.CONFIRMED,
    ]);
  });
});

describe('PATCH /api/v1/check-ins/:id/checkout – Student Check-Out', () => {
  it('enforces staff/manager permissions, validates check-in ID, and checks record existence', async () => {
    const { token: studentToken } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Aarav Sharma'
    );
    const { token: staffToken } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );

    const fakeId = new mongoose.Types.ObjectId().toString();

    const unauthRes = await request(app).patch(`/api/v1/check-ins/${fakeId}/checkout`);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .patch(`/api/v1/check-ins/${fakeId}/checkout`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    const badIdRes = await request(app)
      .patch('/api/v1/check-ins/not-a-valid-id/checkout')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(badIdRes.status).toBe(400);

    const notFoundRes = await request(app)
      .patch(`/api/v1/check-ins/${fakeId}/checkout`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('checks out active check-in, calculates duration, updates booking/seat/occupancy, preserves maintenance, and blocks duplicate/concurrent check-outs', async () => {
    const { token: staffToken, user: staffUser } = await createUserWithToken(
      ROLES.STAFF,
      'staff@studyclub.in',
      'Desk Staff'
    );
    const { token: managerToken } = await createUserWithToken(
      ROLES.MANAGER,
      'manager@studyclub.in',
      'Floor Manager'
    );
    const { user: student } = await createUserWithToken(
      ROLES.STUDENT,
      'student@studyclub.in',
      'Ananya Rao'
    );

    const space = await Space.create({
      name: 'Silent Reading Hall',
      slug: 'silent-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Quiet hall',
      capacity: 10,
      floor: '1st Floor',
      isActive: true,
    });

    const [seat1, seatMaintenance] = await Seat.create([
      { space: space._id, seatCode: 'A01', status: SEAT_STATUS.OCCUPIED },
      { space: space._id, seatCode: 'A02', status: SEAT_STATUS.MAINTENANCE },
    ]);

    const nowMs = Date.now();
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);

    const checkedInAt = new Date(nowMs - 45 * 60 * 1000);
    const [booking1, booking2] = await Booking.create([
      {
        user: student._id,
        space: space._id,
        seat: seat1._id,
        startTime: new Date(nowMs - 60 * 60 * 1000),
        endTime: new Date(nowMs + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: student._id,
        space: space._id,
        seat: seatMaintenance._id,
        startTime: new Date(nowMs - 60 * 60 * 1000),
        endTime: new Date(nowMs + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
    ]);

    const activeCheckIn = await CheckIn.create({
      student: student._id,
      booking: booking1._id,
      space: space._id,
      seat: seat1._id,
      checkedInBy: staffUser._id,
      checkedInAt,
      status: CHECK_IN_STATUS.ACTIVE,
    });

    // 1. Concurrent check-out attempts -> exactly one 200 and one 409
    const [resA, resB] = await Promise.all([
      request(app)
        .patch(`/api/v1/check-ins/${activeCheckIn._id.toString()}/checkout`)
        .set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .patch(`/api/v1/check-ins/${activeCheckIn._id.toString()}/checkout`)
        .set('Authorization', `Bearer ${managerToken}`),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const successRes = resA.status === 200 ? resA : resB;
    expect(successRes.body.success).toBe(true);
    expect(successRes.body.data.checkIn).toMatchObject({
      id: activeCheckIn._id.toString(),
      studentId: student._id.toString(),
      bookingId: booking1._id.toString(),
      bookingReference: `BK-${booking1._id.toString().slice(-6).toUpperCase()}`,
      seatId: seat1._id.toString(),
      status: CHECK_IN_STATUS.COMPLETED,
    });
    expect(successRes.body.data.checkIn.checkedOutAt).toBeDefined();
    expect(successRes.body.data.checkIn.checkedOutBy).toBeDefined();
    expect(successRes.body.data.checkIn.durationMinutes).toBeGreaterThanOrEqual(44);
    expect(successRes.body.data.checkIn.durationMinutes).toBeLessThanOrEqual(46);

    // 2. Subsequent check-out on already-completed check-in returns 409
    const duplicateRes = await request(app)
      .patch(`/api/v1/check-ins/${activeCheckIn._id.toString()}/checkout`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(duplicateRes.status).toBe(409);

    // 3. Booking updated to COMPLETED, seat1 released to AVAILABLE
    const [updatedBooking1, updatedSeat1] = await Promise.all([
      Booking.findById(booking1._id).lean(),
      Seat.findById(seat1._id).lean(),
    ]);
    expect(updatedBooking1?.status).toBe(BOOKING_STATUS.COMPLETED);
    expect(updatedSeat1?.status).toBe(SEAT_STATUS.AVAILABLE);

    // 4. Maintenance seat is NOT flipped to AVAILABLE on check-out
    const completedCheckIn2 = await CheckIn.create({
      student: student._id,
      booking: booking2._id,
      space: space._id,
      seat: seatMaintenance._id,
      checkedInBy: staffUser._id,
      checkedInAt,
      status: CHECK_IN_STATUS.ACTIVE,
    });

    const maintenanceCheckOutRes = await request(app)
      .patch(`/api/v1/check-ins/${completedCheckIn2._id.toString()}/checkout`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(maintenanceCheckOutRes.status).toBe(200);

    const stillMaintenanceSeat = await Seat.findById(seatMaintenance._id).lean();
    expect(stillMaintenanceSeat?.status).toBe(SEAT_STATUS.MAINTENANCE);

    // 5. Occupancy & Today overview reflect released seats and completed attendance
    const [todayRes, occupancyRes] = await Promise.all([
      request(app)
        .get('/api/v1/operations/today')
        .set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .get('/api/v1/operations/occupancy')
        .set('Authorization', `Bearer ${staffToken}`),
    ]);

    expect(todayRes.status).toBe(200);
    expect(todayRes.body.data.summary.activeCheckIns).toBe(0);
    expect(todayRes.body.data.summary.todayArrivals).toBe(2);

    const arrival1 = todayRes.body.data.arrivals.items.find(
      (i: { id: string }) => i.id === booking1._id.toString()
    );
    expect(arrival1).toMatchObject({
      arrivalStatus: 'ARRIVED',
      bookingStatus: BOOKING_STATUS.COMPLETED,
      checkInId: null,
    });
    expect(arrival1.checkedOutAt).toBeTruthy();

    expect(occupancyRes.status).toBe(200);
    expect(occupancyRes.body.data.overall).toMatchObject({
      totalSeats: 2,
      occupiedSeats: 0,
      availableSeats: 1,
      blockedSeats: 1,
      activeCheckIns: 0,
      occupancyPercentage: 0,
    });
  });
});

describe('GET /api/v1/check-ins – Student Attendance History', () => {
  it('enforces permissions, validates filters, and scopes staff actor visibility by role', async () => {
    const unauthRes = await request(app).get('/api/v1/check-ins');
    expect(unauthRes.status).toBe(401);

    const [
      { token: studentToken, user: studentA },
      { token: staff1Token, user: staff1 },
      { token: staff2Token, user: staff2 },
      { token: managerToken },
    ] = await Promise.all([
      createUserWithToken(ROLES.STUDENT, 'student.a@studyclub.in', 'Aarav Sharma'),
      createUserWithToken(ROLES.STAFF, 'staff1@studyclub.in', 'Desk Staff One'),
      createUserWithToken(ROLES.STAFF, 'staff2@studyclub.in', 'Desk Staff Two'),
      createUserWithToken(ROLES.MANAGER, 'manager@studyclub.in', 'Floor Manager'),
    ]);

    const studentForbidden = await request(app)
      .get('/api/v1/check-ins')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentForbidden.status).toBe(403);

    const badStatusRes = await request(app)
      .get('/api/v1/check-ins?status=BOGUS')
      .set('Authorization', `Bearer ${staff1Token}`);
    expect(badStatusRes.status).toBe(400);

    const badRangeRes = await request(app)
      .get('/api/v1/check-ins?from=2026-12-28&to=2026-12-20')
      .set('Authorization', `Bearer ${staff1Token}`);
    expect(badRangeRes.status).toBe(400);

    const [activeSpace, inactiveSpace] = await Space.create([
      {
        name: 'Silent Reading Hall',
        slug: 'silent-reading-hall',
        category: SPACE_CATEGORIES.READING_LIBRARY,
        description: 'Quiet hall',
        capacity: 15,
        isActive: true,
      },
      {
        name: 'Archived Room',
        slug: 'archived-room',
        category: SPACE_CATEGORIES.MEETING_POD,
        description: 'Inactive space',
        capacity: 5,
        isActive: false,
      },
    ]);

    const seat = await Seat.create({
      space: activeSpace._id,
      seatCode: 'D07',
      status: SEAT_STATUS.AVAILABLE,
    });

    const studentB = await User.create({
      fullName: 'Diya Kapoor',
      email: 'diya@studyclub.in',
      password: 'Password123!',
      role: ROLES.STUDENT,
      isActive: true,
    });

    const plan = await Membership.create({
      name: 'Scholar Monthly',
      slug: 'scholar-monthly',
      tagline: 'Full access',
      description: 'Library & coworking',
      priceMonthly: 1999,
    });

    const subA = await Subscription.create({
      user: studentA._id,
      membership: plan._id,
      startDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      status: SUBSCRIPTION_STATUS.ACTIVE,
    });

    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [booking1, booking2, inactiveBooking] = await Booking.create([
      {
        user: studentA._id,
        space: activeSpace._id,
        seat: seat._id,
        startTime: yesterday,
        endTime: new Date(yesterday.getTime() + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.COMPLETED,
      },
      {
        user: studentB._id,
        space: activeSpace._id,
        startTime: now,
        endTime: new Date(now.getTime() + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.CHECKED_IN,
      },
      {
        user: studentA._id,
        space: inactiveSpace._id,
        startTime: now,
        endTime: new Date(now.getTime() + 2 * 60 * 60 * 1000),
        status: BOOKING_STATUS.COMPLETED,
      },
    ]);

    await CheckIn.create([
      {
        student: studentA._id,
        booking: booking1._id,
        space: activeSpace._id,
        seat: seat._id,
        checkedInBy: staff1._id,
        checkedOutBy: staff2._id,
        checkedInAt: yesterday,
        checkedOutAt: new Date(yesterday.getTime() + 75 * 60 * 1000),
        durationMinutes: 75,
        status: CHECK_IN_STATUS.COMPLETED,
      },
      {
        student: studentB._id,
        booking: booking2._id,
        space: activeSpace._id,
        checkedInBy: staff2._id,
        checkedInAt: now,
        status: CHECK_IN_STATUS.ACTIVE,
      },
      // Inactive space check-in should be excluded by authorized record scope
      {
        student: studentA._id,
        booking: inactiveBooking._id,
        space: inactiveSpace._id,
        checkedInBy: staff1._id,
        checkedInAt: now,
        checkedOutAt: now,
        durationMinutes: 0,
        status: CHECK_IN_STATUS.COMPLETED,
      },
    ]);

    // 1. STAFF 1 sees own actor name (Desk Staff One), but NOT staff2's actor name
    const staff1ViewRes = await request(app)
      .get('/api/v1/check-ins')
      .set('Authorization', `Bearer ${staff1Token}`);

    expect(staff1ViewRes.status).toBe(200);
    expect(staff1ViewRes.body.data.pagination.total).toBe(2);

    const recordAForStaff1 = staff1ViewRes.body.data.records.find(
      (r: { studentName: string }) => r.studentName === 'Aarav Sharma'
    );
    const recordBForStaff1 = staff1ViewRes.body.data.records.find(
      (r: { studentName: string }) => r.studentName === 'Diya Kapoor'
    );
    expect(recordAForStaff1.checkedInByName).toBe('Desk Staff One');
    expect(recordAForStaff1.checkedOutByName).toBeNull();
    expect(recordBForStaff1.checkedInByName).toBeNull();

    // 2. MANAGER sees ALL responsible staff actor names
    const managerViewRes = await request(app)
      .get('/api/v1/check-ins')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(managerViewRes.status).toBe(200);
    const recordAForManager = managerViewRes.body.data.records.find(
      (r: { studentName: string }) => r.studentName === 'Aarav Sharma'
    );
    expect(recordAForManager).toMatchObject({
      bookingReference: `BK-${booking1._id.toString().slice(-6).toUpperCase()}`,
      studentName: 'Aarav Sharma',
      membershipId: `MEM-${subA._id.toString().slice(-6).toUpperCase()}`,
      seatNumber: 'D07',
      durationMinutes: 75,
      status: CHECK_IN_STATUS.COMPLETED,
      attendanceStatus: 'CHECKED_OUT',
      checkedInByName: 'Desk Staff One',
      checkedOutByName: 'Desk Staff Two',
    });

    // 3. Search by membership ID
    const memId = `MEM-${subA._id.toString().slice(-6).toUpperCase()}`;
    const byMemRes = await request(app)
      .get(`/api/v1/check-ins?q=${memId.toLowerCase()}`)
      .set('Authorization', `Bearer ${staff2Token}`);

    expect(byMemRes.status).toBe(200);
    expect(byMemRes.body.data.pagination.total).toBe(1);
    expect(byMemRes.body.data.records[0].studentName).toBe('Aarav Sharma');

    // 4. Filter by status & date range + pagination
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const activeTodayRes = await request(app)
      .get(`/api/v1/check-ins?from=${todayYmd}&to=${todayYmd}&status=CHECKED_IN&page=1&limit=1`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(activeTodayRes.status).toBe(200);
    expect(activeTodayRes.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });
    expect(activeTodayRes.body.data.records[0]).toMatchObject({
      studentName: 'Diya Kapoor',
      status: CHECK_IN_STATUS.ACTIVE,
      attendanceStatus: 'CHECKED_IN',
      checkedOutAt: null,
      durationMinutes: null,
    });
  });
});

describe('PATCH /api/v1/operations/bookings/:bookingId/no-show', () => {
  it('checks access, reason, expiry and attendance and audits only one concurrent request', async () => {
    const staff = await createUserWithToken(ROLES.STAFF, 'desk@example.com', 'Desk Staff');
    const student = await createUserWithToken(ROLES.STUDENT, 'member@example.com', 'Club Member');
    const booking = await Booking.create({
      user: student.user._id, space: new mongoose.Types.ObjectId(),
      startTime: new Date(Date.now() - 3600000), endTime: new Date(Date.now() + 3600000),
    });
    const url = '/api/v1/operations/bookings/' + booking.id + '/no-show';
    const mark = (token = staff.token, reason = '  Absent  ') =>
      request(app).patch(url).set('Authorization', 'Bearer ' + token).send({ reason });
    await request(app).patch(url).expect(401);
    await mark(student.token).expect(403);
    await mark(staff.token, '   ').expect(400);
    await mark().expect(409);
    booking.endTime = new Date(Date.now() - 1000);
    await booking.save();
    const attendance = await CheckIn.create({
      student: booking.user, space: booking.space, booking: booking._id, checkedInBy: staff.user._id,
    });
    await mark().expect(409);
    await attendance.deleteOne();
    const results = await Promise.all([mark(), mark()]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await Booking.findById(booking.id))?.status).toBe(BOOKING_STATUS.NO_SHOW);
    const logs = await AuditLog.find({ resourceId: booking.id, action: 'BOOKING_NO_SHOW' });
    expect(logs).toHaveLength(1);
    expect(logs[0].actor?.toString()).toBe(staff.user.id);
    expect(logs[0].metadata?.reason).toBe('Absent');
  });
});
