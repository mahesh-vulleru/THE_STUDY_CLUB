import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { BookRequest } from '../src/modules/student/bookRequest.model';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_library_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), BookRequest.deleteMany({})]);
});

describe('Student Dashboard – Library Book Requests', () => {
  it('forces REQUESTED status and isolates requests per student', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'B1', email: 'lib1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'B2', email: 'lib2@studyclub.in', password: 'Password123!' }),
    ]);

    const created = await request(app)
      .post('/api/v1/student/library/requests')
      .set('Authorization', `Bearer ${r1.body.data.accessToken}`)
      .send({ title: 'Clean Code', author: 'Robert Martin', status: 'APPROVED' });
    expect(created.status).toBe(201);
    expect(created.body.data.request.status).toBe('REQUESTED');

    const attack = await request(app)
      .delete(`/api/v1/student/library/requests/${created.body.data.request.id}`)
      .set('Authorization', `Bearer ${r2.body.data.accessToken}`);
    expect(attack.status).toBe(404);

    const cancel = await request(app)
      .delete(`/api/v1/student/library/requests/${created.body.data.request.id}`)
      .set('Authorization', `Bearer ${r1.body.data.accessToken}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.request.status).toBe('CANCELLED');
  });
});
