import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { Event } from '../src/models/Event';
import { EventRsvp } from '../src/modules/student/eventRsvp.model';
import { EVENT_STATUS } from '../src/constants/statuses';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_events_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({}), EventRsvp.deleteMany({})]);
});

const register = async (email: string) => {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Event Student',
    email,
    password: 'Password123!',
  });
  return { token: res.body.data.accessToken as string };
};

describe('Student Dashboard – Events & Workshop RSVPs', () => {
  it('enforces capacity and lets students RSVP/cancel their own spot', async () => {
    const s1 = await register('e1@studyclub.in');
    const s2 = await register('e2@studyclub.in');
    const event = await Event.create({
      title: 'Deep Focus Lab',
      slug: 'deep-focus-lab',
      description: 'Workshop',
      date: new Date(Date.now() + 86400000 * 3),
      capacity: 1,
      status: EVENT_STATUS.UPCOMING,
    });

    const r1 = await request(app)
      .post(`/api/v1/student/events/${event._id}/rsvp`)
      .set('Authorization', `Bearer ${s1.token}`);
    expect(r1.status).toBe(201);

    const full = await request(app)
      .post(`/api/v1/student/events/${event._id}/rsvp`)
      .set('Authorization', `Bearer ${s2.token}`);
    expect(full.status).toBe(409);

    const cancel = await request(app)
      .delete(`/api/v1/student/events/${event._id}/rsvp`)
      .set('Authorization', `Bearer ${s1.token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.rsvp.status).toBe('CANCELLED');

    const r2 = await request(app)
      .post(`/api/v1/student/events/${event._id}/rsvp`)
      .set('Authorization', `Bearer ${s2.token}`);
    expect(r2.status).toBe(201);
  });
});
