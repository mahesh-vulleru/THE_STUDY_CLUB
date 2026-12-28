import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { env } from '../src/config/env';
import { ROLES } from '../src/constants/roles';
import { CafeCategory } from '../src/models/CafeCategory';
import { User } from '../src/models/User';

function makeToken(userId: string, role: string, email: string) {
  return jwt.sign({ sub: userId, role, email }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_cafe_cat_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), CafeCategory.deleteMany({})]);
});

describe('/api/v1/cafe/categories', () => {
  it('blocks unauthenticated and STUDENT access', async () => {
    const unauth = await request(app).get('/api/v1/cafe/categories');
    expect(unauth.status).toBe(401);

    const student = await User.create({
      fullName: 'Student',
      email: 'stu@studyclub.in',
      password: 'Password123!',
      role: ROLES.STUDENT,
    });
    const res = await request(app)
      .get('/api/v1/cafe/categories')
      .set('Authorization', `Bearer ${makeToken(student._id.toString(), student.role, student.email)}`);
    expect(res.status).toBe(403);
  });

  it('creates, lists, searches, rejects duplicates, updates, and archives categories', async () => {
    const manager = await User.create({
      fullName: 'Manager',
      email: 'mgr@studyclub.in',
      password: 'Password123!',
      role: ROLES.MANAGER,
    });
    const token = makeToken(manager._id.toString(), manager.role, manager.email);

    // Create
    const createRes = await request(app)
      .post('/api/v1/cafe/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Specialty Coffee', description: 'Espresso & pour overs' });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.category._id;

    // Duplicate (case-insensitive)
    const dupRes = await request(app)
      .post('/api/v1/cafe/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'specialty coffee' });
    expect(dupRes.status).toBe(409);

    // Search
    const searchRes = await request(app)
      .get('/api/v1/cafe/categories?search=Espresso')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.categories).toHaveLength(1);

    // Update
    const updateRes = await request(app)
      .patch(`/api/v1/cafe/categories/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Artisan Coffee', description: 'Single origin brews' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.category.name).toBe('Artisan Coffee');

    // Archive
    const archiveRes = await request(app)
      .patch(`/api/v1/cafe/categories/${id}/archive`)
      .set('Authorization', `Bearer ${token}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.category.status).toBe('ARCHIVED');
  });
});
