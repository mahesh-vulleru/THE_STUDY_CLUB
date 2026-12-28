import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Notification } from '../src/models/Notification';
import { Space } from '../src/models/Space';
import { Booking } from '../src/models/Booking';
import { BOOKING_STATUS, SPACE_CATEGORIES } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_att_notif_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Notification.deleteMany({}),
    Space.deleteMany({}),
    Booking.deleteMany({}),
  ]);
});

const register = async (email: string) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Student',
    email,
    password: 'Password123!',
  });
  return { id: res.body.data.user.id as string, token: res.body.data.accessToken as string };
};

describe('Student Dashboard – Feature 5: Attendance & Notifications', () => {
  it('marks only own notifications as read and blocks cross-student access', async () => {
    const sA = await register('na@studyclub.in');
    const sB = await register('nb@studyclub.in');

    const nA = await Notification.create({
      user: sA.id,
      title: 'Booking Reminder',
      message: 'Your seat starts soon',
      type: 'INFO',
      isRead: false,
    });

    const attack = await request(app)
      .patch(`/api/v1/student/notifications/${nA._id}/read`)
      .set('Authorization', `Bearer ${sB.token}`);
    expect(attack.status).toBe(404);

    const mark = await request(app)
      .patch(`/api/v1/student/notifications/${nA._id}/read`)
      .set('Authorization', `Bearer ${sA.token}`);
    expect(mark.status).toBe(200);
    expect(mark.body.data.notification.isRead).toBe(true);
  });

  it('computes attendance summary scoped to authenticated student', async () => {
    const sA = await register('aa@studyclub.in');
    const sB = await register('ab@studyclub.in');
    const space = await Space.create({
      name: 'Library',
      slug: 'library-att',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Lib',
      capacity: 10,
    });

    await Booking.create({
      user: sA.id,
      space: space._id,
      startTime: new Date('2026-12-01T09:00:00Z'),
      endTime: new Date('2026-12-01T12:00:00Z'),
      status: BOOKING_STATUS.COMPLETED,
    });

    const resA = await request(app)
      .get('/api/v1/student/attendance')
      .set('Authorization', `Bearer ${sA.token}`);
    expect(resA.status).toBe(200);
    expect(resA.body.data.summary.completed).toBe(1);
    expect(resA.body.data.summary.totalHours).toBe(3);

    const resB = await request(app)
      .get('/api/v1/student/attendance')
      .set('Authorization', `Bearer ${sB.token}`);
    expect(resB.status).toBe(200);
    expect(resB.body.data.summary.completed).toBe(0);
  });
});
