import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { LostFoundItem } from '../src/modules/student/lostFound.model';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_lf_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), LostFoundItem.deleteMany({})]);
});

describe('Student Dashboard – Lost & Found Board', () => {
  it('hides reporter identity and restricts resolve to owner', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({ fullName: 'LF1', email: 'lf1@studyclub.in', password: 'Password123!' }),
      request(app).post('/api/v1/auth/register').send({ fullName: 'LF2', email: 'lf2@studyclub.in', password: 'Password123!' }),
    ]);

    const post = await request(app)
      .post('/api/v1/student/lost-found')
      .set('Authorization', `Bearer ${r1.body.data.accessToken}`)
      .send({ kind: 'LOST', title: 'Blue Bottle', description: 'Left near window seat', location: 'Reading Hall' });
    expect(post.status).toBe(201);

    const list2 = await request(app)
      .get('/api/v1/student/lost-found')
      .set('Authorization', `Bearer ${r2.body.data.accessToken}`);
    expect(list2.body.data.items[0].isOwner).toBe(false);
    expect(list2.body.data.items[0].reporter).toBeUndefined();

    const attack = await request(app)
      .patch(`/api/v1/student/lost-found/${post.body.data.item.id}/resolve`)
      .set('Authorization', `Bearer ${r2.body.data.accessToken}`);
    expect(attack.status).toBe(404);

    const ok = await request(app)
      .patch(`/api/v1/student/lost-found/${post.body.data.item.id}/resolve`)
      .set('Authorization', `Bearer ${r1.body.data.accessToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.item.status).toBe('RESOLVED');
  });
});
