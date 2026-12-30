import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { User } from '../src/models/User';
import { PomodoroSession, StudyGoal } from '../src/modules/student/studyGoal.model';

beforeAll(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/the_study_club_student_goals_test');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), StudyGoal.deleteMany({}), PomodoroSession.deleteMany({})]);
});

describe('Student Dashboard – Study Goals & Pomodoro', () => {
  it('updates goals and logs completed pomodoro sessions scoped to student', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Focus Student',
      email: 'focus@studyclub.in',
      password: 'Password123!',
    });
    const token = reg.body.data.accessToken as string;

    const g = await request(app)
      .patch('/api/v1/student/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ dailyTargetHours: 6, weeklyTargetHours: 30 });
    expect(g.status).toBe(200);
    expect(g.body.data.goals.dailyTargetHours).toBe(6);

    const p = await request(app)
      .post('/api/v1/student/pomodoro')
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'DSA Practice', durationMinutes: 30 });
    expect(p.status).toBe(201);
    expect(p.body.data.goals.todayHours).toBe(0.5);
    expect(p.body.data.goals.recentSessions).toHaveLength(1);
  });
});
