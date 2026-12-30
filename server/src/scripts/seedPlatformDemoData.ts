import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../constants/roles';
import {
  BOOKING_STATUS,
  MEMBERSHIP_STATUS,
  PAYMENT_STATUS,
  SEAT_STATUS,
  SPACE_CATEGORIES,
  SUBSCRIPTION_STATUS,
} from '../constants/statuses';
import { AuditLog } from '../models/AuditLog';
import { Booking } from '../models/Booking';
import { CheckIn } from '../models/CheckIn';
import { Membership } from '../models/Membership';
import { Notification } from '../models/Notification';
import { Payment } from '../models/Payment';
import { Seat } from '../models/Seat';
import { Space } from '../models/Space';
import { Subscription } from '../models/Subscription';
import { User } from '../models/User';

dotenv.config();

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run demo seed script in production.');
  process.exit(1);
}

const DEMO_PASSWORD = 'Password123!';

const MEMBERSHIP_PLANS = [
  { name: 'Demo Day Pass', slug: 'demo-day-pass', price: 199, durationDays: 1, description: 'Single-day reading library access', features: ['Reading library', 'Fiber Wi-Fi', 'Power outlet'], status: MEMBERSHIP_STATUS.ACTIVE },
  { name: 'Demo Focus Monthly', slug: 'demo-focus-monthly', price: 1799, durationDays: 30, description: 'Ideal for competitive exam & engineering students', features: ['Unlimited 7 AM–10 PM', 'Quiet zone priority', '4h meeting pod'], status: MEMBERSHIP_STATUS.ACTIVE },
  { name: 'Demo Creator Pro', slug: 'demo-creator-pro', price: 2999, durationDays: 30, description: 'Built for researchers, freelancers, and teams', features: ['Extended access', 'Dedicated desk', '12h meeting pods'], status: MEMBERSHIP_STATUS.ACTIVE },
];

const DEMO_SPACES = [
  { name: 'Demo Reading Hall A', slug: 'demo-reading-hall-a', category: SPACE_CATEGORIES.READING_LIBRARY, floor: '1st Floor', capacity: 20, hourlyRate: 50, description: 'Sound-insulated quiet study zone' },
  { name: 'Demo Coworking Bay', slug: 'demo-coworking-bay', category: SPACE_CATEGORIES.COWORKING_DESK, floor: '2nd Floor', capacity: 16, hourlyRate: 75, description: 'Collaborative open desk area' },
  { name: 'Demo Innovation Pod', slug: 'demo-innovation-pod', category: SPACE_CATEGORIES.MEETING_POD, floor: '2nd Floor', capacity: 6, hourlyRate: 200, description: 'Whiteboard-equipped team pod' },
];

async function seedPlatformDemoData() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/the_study_club';
  await mongoose.connect(uri);

  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Seed 10 demo staff + 20 demo students (never overwrites real non-demo emails)
  const staffIds: mongoose.Types.ObjectId[] = [];
  for (let i = 1; i <= 10; i++) {
    const email = `demo.staff${i}@studyclub.in`;
    const doc = await User.findOneAndUpdate(
      { email },
      { fullName: `Staff Member ${i}`, email, password: hashedPassword, role: ROLES.STAFF, isActive: true },
      { upsert: true, new: true }
    );
    staffIds.push(doc._id as mongoose.Types.ObjectId);
  }

  const studentIds: mongoose.Types.ObjectId[] = [];
  for (let i = 1; i <= 20; i++) {
    const email = `demo.student${i}@studyclub.in`;
    const doc = await User.findOneAndUpdate(
      { email },
      {
        fullName: `Demo Student ${i}`,
        email,
        password: hashedPassword,
        role: ROLES.STUDENT,
        institution: i % 2 === 0 ? 'IIT Hyderabad' : 'Osmania University',
        isActive: true,
      },
      { upsert: true, new: true }
    );
    studentIds.push(doc._id as mongoose.Types.ObjectId);
  }

  // 2. Seed Membership Plans
  const plans = [];
  for (const plan of MEMBERSHIP_PLANS) {
    const doc = await Membership.findOneAndUpdate({ slug: plan.slug }, plan, {
      upsert: true,
      new: true,
    });
    plans.push(doc);
  }

  // 3. Seed Spaces & Seats
  const spaces = [];
  const allSeats: Array<{ spaceId: mongoose.Types.ObjectId; seatId: mongoose.Types.ObjectId }> = [];
  for (const sp of DEMO_SPACES) {
    const spaceDoc = await Space.findOneAndUpdate({ slug: sp.slug }, sp, {
      upsert: true,
      new: true,
    });
    spaces.push(spaceDoc);
    for (let s = 1; s <= 6; s++) {
      const seatCode = `${sp.slug.slice(-1).toUpperCase()}-${String(s).padStart(2, '0')}`;
      const seatDoc = await Seat.findOneAndUpdate(
        { space: spaceDoc._id, seatCode },
        {
          space: spaceDoc._id,
          seatCode,
          label: `Desk ${seatCode}`,
          status: s === 6 ? SEAT_STATUS.MAINTENANCE : s % 3 === 0 ? SEAT_STATUS.OCCUPIED : SEAT_STATUS.AVAILABLE,
        },
        { upsert: true, new: true }
      );
      allSeats.push({ spaceId: spaceDoc._id as mongoose.Types.ObjectId, seatId: seatDoc._id as mongoose.Types.ObjectId });
    }
  }

  // 4. Seed Subscriptions (Active, Pending approval, Expired)
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  for (let i = 0; i < 12; i++) {
    const studentId = studentIds[i];
    const plan = plans[i % plans.length];
    const status =
      i < 7
        ? SUBSCRIPTION_STATUS.ACTIVE
        : i < 10
        ? SUBSCRIPTION_STATUS.PENDING
        : SUBSCRIPTION_STATUS.EXPIRED;

    const existing = await Subscription.findOne({ user: studentId, membership: plan._id });
    if (!existing) {
      await Subscription.create({
        user: studentId,
        membership: plan._id,
        startDate: new Date(now.getTime() - (i < 10 ? 5 : 40) * dayMs),
        endDate: new Date(now.getTime() + (i < 10 ? 25 : -10) * dayMs),
        amountPaid: plan.price,
        status,
      });
    }
  }

  // 5. Seed Bookings (Upcoming Confirmed, Completed, Cancelled) & CheckIns
  for (let i = 0; i < 10; i++) {
    const ref = `DEMO-BK-${100 + i}`;
    const existing = await Booking.findOne({ bookingReference: ref });
    if (existing) continue;

    const studentId = studentIds[i];
    const seatPair = allSeats[i % allSeats.length];
    const status =
      i < 4
        ? BOOKING_STATUS.CONFIRMED
        : i < 8
        ? BOOKING_STATUS.COMPLETED
        : BOOKING_STATUS.CANCELLED;

    const startTime =
      status === BOOKING_STATUS.CONFIRMED
        ? new Date(now.getTime() + (i + 1) * 2 * 60 * 60 * 1000)
        : new Date(now.getTime() - (i + 1) * dayMs);
    const endTime = new Date(startTime.getTime() + 3 * 60 * 60 * 1000);

    const booking = await Booking.create({
      bookingReference: ref,
      user: studentId,
      space: seatPair.spaceId,
      seat: seatPair.seatId,
      startTime,
      endTime,
      status,
    });

    if (status === BOOKING_STATUS.COMPLETED) {
      await CheckIn.findOneAndUpdate(
        { booking: booking._id },
        {
          user: studentId,
          student: studentId,
          booking: booking._id,
          space: seatPair.spaceId,
          seat: seatPair.seatId,
          checkedInBy: staffIds[i % staffIds.length],
          status: 'CHECKED_OUT',
          checkInTime: startTime,
          checkOutTime: endTime,
        },
        { upsert: true }
      );
    }

    await Payment.findOneAndUpdate(
      { transactionRef: `DEMO-PAY-${ref}` },
      {
        user: studentId,
        booking: booking._id,
        amount: 150,
        currency: 'INR',
        method: i % 2 === 0 ? 'UPI' : 'CARD',
        transactionRef: `DEMO-PAY-${ref}`,
        status: status === BOOKING_STATUS.CANCELLED ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PAID,
        paidAt: startTime,
      },
      { upsert: true }
    );
  }

  // 6. Seed Notifications & Audit Logs
  await Notification.findOneAndUpdate(
    { user: studentIds[0], title: 'Demo Booking Confirmed' },
    {
      user: studentIds[0],
      title: 'Demo Booking Confirmed',
      message: 'Your upcoming seat booking in Demo Reading Hall A is confirmed.',
      type: 'SUCCESS',
      link: '/dashboard/student?tab=bookings',
    },
    { upsert: true }
  );

  await AuditLog.findOneAndUpdate(
    { action: 'SEED_PLATFORM_DEMO_DATA', resource: 'PLATFORM' },
    { actor: staffIds[0], action: 'SEED_PLATFORM_DEMO_DATA', resource: 'PLATFORM' },
    { upsert: true }
  );

  console.log('Seeded 10 staff, 20 students, 3 plans, 3 spaces, 18 seats, 12 subscriptions, 10 bookings, check-ins, and payments.');
  await mongoose.disconnect();
}

seedPlatformDemoData().catch((err) => {
  console.error(err);
  process.exit(1);
});
