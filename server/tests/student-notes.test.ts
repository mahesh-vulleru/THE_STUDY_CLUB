import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { StudyNote } from '../src/modules/student/studyNote.model';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_notes_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), StudyNote.deleteMany({})]);
});

describe('Student Dashboard – Quick Study Notes', () => {
  it('creates, toggles, deletes own notes and blocks cross-student access', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'N1', email: 'n1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'N2', email: 'n2@studyclub.in', password: 'Password123!' }),
    ]);
    const t1 = r1.body.data.accessToken as string;
    const t2 = r2.body.data.accessToken as string;

    const add = await request(app)
      .post('/api/v1/student/notes')
      .set('Authorization', `Bearer ${t1}`)
      .send({ text: 'Revise graph algorithms' });
    expect(add.status).toBe(201);
    const id = add.body.data.note.id as string;

    const attack = await request(app)
      .patch(`/api/v1/student/notes/${id}/toggle`)
      .set('Authorization', `Bearer ${t2}`);
    expect(attack.status).toBe(404);

    const toggle = await request(app)
      .patch(`/api/v1/student/notes/${id}/toggle`)
      .set('Authorization', `Bearer ${t1}`);
    expect(toggle.status).toBe(200);
    expect(toggle.body.data.note.isDone).toBe(true);

    const del = await request(app)
      .delete(`/api/v1/student/notes/${id}`)
      .set('Authorization', `Bearer ${t1}`);
    expect(del.status).toBe(200);
  });
});
