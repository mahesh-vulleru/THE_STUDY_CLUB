import mongoose from 'mongoose';
import { env } from '../../config/env';
import {
  EVENT_STATUS,
  MEMBERSHIP_STATUS,
  SEAT_STATUS,
  SPACE_CATEGORIES,
} from '../../constants/statuses';
import { Event } from '../../models/Event';
import { Membership } from '../../models/Membership';
import { Seat } from '../../models/Seat';
import { Space } from '../../models/Space';
import { PromoCode } from './promoCode.model';

const runSeed = async () => {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed script in production.');
  }

  await mongoose.connect(env.MONGODB_URI);

  // 1. Membership Plans
  const plans = [
    {
      name: 'Quiet Scholar',
      slug: 'quiet-scholar',
      tagline: 'Essential reading library access',
      description: 'Ideal for daily independent study sessions.',
      priceMonthly: 1499,
      priceQuarterly: 3999,
      currency: 'INR',
      features: ['Reading Library access', 'High-speed Wi-Fi', 'Power outlets'],
      accessHours: '7:00 AM – 10:00 PM',
      isPopular: false,
      status: MEMBERSHIP_STATUS.ACTIVE,
      sortOrder: 1,
    },
    {
      name: 'Focus Pro',
      slug: 'focus-pro',
      tagline: 'All-zone access with priority desk booking',
      description: 'Best for exam prep, builders, and researchers.',
      priceMonthly: 2499,
      priceQuarterly: 6499,
      currency: 'INR',
      features: [
        'All study zones & Innovation Lab',
        'Priority seat booking',
        'Complimentary workshop entry',
        'Locker reservation eligibility',
      ],
      accessHours: '6:00 AM – 11:00 PM',
      isPopular: true,
      status: MEMBERSHIP_STATUS.ACTIVE,
      sortOrder: 2,
    },
  ];
  for (const plan of plans) {
    await Membership.findOneAndUpdate({ slug: plan.slug }, plan, { upsert: true });
  }

  // 2. Spaces & Seats
  const spaces = [
    {
      name: 'Quiet Reading Hall',
      slug: 'quiet-reading-hall',
      category: SPACE_CATEGORIES.READING_LIBRARY,
      description: 'Whisper-quiet desks designed for deep focus.',
      capacity: 12,
      amenities: ['Wi-Fi', 'Power Outlet', 'Ergonomic Chair', 'Reading Lamp'],
      hourlyRate: 0,
      floor: '1st Floor',
      isActive: true,
      prefix: 'Q',
    },
    {
      name: 'Collaboration Pod Zone',
      slug: 'collaboration-pod-zone',
      category: SPACE_CATEGORIES.MEETING_POD,
      description: 'Acoustic pods for study groups and mentoring.',
      capacity: 6,
      amenities: ['Whiteboard', 'Wi-Fi', 'Power Outlet', 'AC'],
      hourlyRate: 0,
      floor: '2nd Floor',
      isActive: true,
      prefix: 'P',
    },
  ];

  for (const { prefix, ...spaceData } of spaces) {
    const space = await Space.findOneAndUpdate({ slug: spaceData.slug }, spaceData, {
      upsert: true,
      new: true,
    });
    for (let i = 1; i <= 6; i += 1) {
      const seatCode = `${prefix}${i}`;
      await Seat.findOneAndUpdate(
        { space: space._id, seatCode },
        {
          space: space._id,
          seatCode,
          hasPowerOutlet: true,
          isQuietZone: prefix === 'Q',
          status: i === 6 && prefix === 'Q' ? SEAT_STATUS.MAINTENANCE : SEAT_STATUS.AVAILABLE,
        },
        { upsert: true }
      );
    }
  }

  // 3. Upcoming Workshop Event
  await Event.findOneAndUpdate(
    { slug: 'deep-work-sprint' },
    {
      title: 'Deep Work Sprint & Planning Workshop',
      slug: 'deep-work-sprint',
      description: 'Learn structured 90-minute focus blocks and weekly goal planning.',
      category: 'Workshop',
      speaker: 'Study Club Mentor Team',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      location: 'Innovation Hub – Hall A',
      capacity: 30,
      isFree: true,
      price: 0,
      status: EVENT_STATUS.UPCOMING,
    },
    { upsert: true }
  );

  // 4. Demo Promo Code
  await PromoCode.findOneAndUpdate(
    { code: 'STUDY20' },
    {
      code: 'STUDY20',
      discountPercent: 20,
      maxUses: 100,
      usedCount: 0,
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
    { upsert: true }
  );

  console.log('Student dashboard demo data seeded (plans, spaces, seats, event, promo STUDY20).');
  await mongoose.disconnect();
};

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
