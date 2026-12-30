import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { env } from '../src/config/env';
import { ROLES } from '../src/constants/roles';
import { CafeCategory } from '../src/models/CafeCategory';
import { CafeMenuItem } from '../src/models/CafeMenuItem';
import { User } from '../src/models/User';

function makeToken(userId: string, role: string, email: string) {
  return jwt.sign({ sub: userId, role, email }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_cafe_items_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), CafeCategory.deleteMany({}), CafeMenuItem.deleteMany({})]);
});

describe('/api/v1/cafe/items', () => {
  it('blocks unauthenticated and STUDENT access', async () => {
    const unauth = await request(app).get('/api/v1/cafe/items');
    expect(unauth.status).toBe(401);

    const student = await User.create({
      fullName: 'Student',
      email: 'stu@studyclub.in',
      password: 'Password123!',
      role: ROLES.STUDENT,
    });
    const res = await request(app)
      .get('/api/v1/cafe/items')
      .set('Authorization', `Bearer ${makeToken(student._id.toString(), student.role, student.email)}`);
    expect(res.status).toBe(403);
  });

  it('validates price > 0, valid category, and supports CRUD + filter', async () => {
    const manager = await User.create({
      fullName: 'Manager',
      email: 'mgr@studyclub.in',
      password: 'Password123!',
      role: ROLES.MANAGER,
    });
    const token = makeToken(manager._id.toString(), manager.role, manager.email);

    const cat = await CafeCategory.create({
      name: 'Coffee',
      normalizedName: 'coffee',
      status: 'ACTIVE',
    });

    // Reject price <= 0
    const badPrice = await request(app)
      .post('/api/v1/cafe/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Latte',
        category: cat._id.toString(),
        price: 0,
        preparationTimeMinutes: 5,
      });
    expect(badPrice.status).toBe(400);

    // Reject nonexistent category
    const missingCat = await request(app)
      .post('/api/v1/cafe/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Latte',
        category: new mongoose.Types.ObjectId().toString(),
        price: 180,
        preparationTimeMinutes: 5,
      });
    expect(missingCat.status).toBe(400);

    // Create valid item
    const createRes = await request(app)
      .post('/api/v1/cafe/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Cappuccino',
        category: cat._id.toString(),
        description: 'Rich espresso with steamed milk',
        price: 180,
        preparationTimeMinutes: 5,
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.item._id;

    // Filter by category and search
    const listRes = await request(app)
      .get(`/api/v1/cafe/items?category=${cat._id.toString()}&search=Capp`)
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);

    // Update
    const patchRes = await request(app)
      .patch(`/api/v1/cafe/items/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 200 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.item.price).toBe(200);

    // Delete
    const delRes = await request(app)
      .delete(`/api/v1/cafe/items/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deactivated).toBe(false);
  });
});
