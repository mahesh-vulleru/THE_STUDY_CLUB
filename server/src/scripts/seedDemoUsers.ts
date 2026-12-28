import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { ROLES } from '../constants/roles';

dotenv.config();

const DEMO_USERS = [
  { fullName: 'Admin User', email: 'admin@studyclub.in', role: ROLES.SUPER_ADMIN },
  { fullName: 'Manager User', email: 'manager@studyclub.in', role: ROLES.MANAGER },
  { fullName: 'Staff User', email: 'staff@studyclub.in', role: ROLES.STAFF },
  { fullName: 'Student User', email: 'student@studyclub.in', role: ROLES.STUDENT },
];

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/the_study_club';
  await mongoose.connect(uri);

  const hashedPassword = await bcrypt.hash('Password123!', 10);

  for (const acc of DEMO_USERS) {
    await User.findOneAndUpdate(
      { email: acc.email },
      {
        fullName: acc.fullName,
        email: acc.email,
        password: hashedPassword,
        role: acc.role,
        isActive: true,
      },
      { upsert: true, new: true }
    );
    console.log(`Seeded ${acc.role}: ${acc.email}`);
  }

  await mongoose.disconnect();
  console.log('Done.');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
