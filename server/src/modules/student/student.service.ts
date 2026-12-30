import crypto from 'crypto';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import {
  BOOKING_STATUS,
  EVENT_STATUS,
  MEMBERSHIP_STATUS,
  PAYMENT_STATUS,
  SEAT_STATUS,
  SUBSCRIPTION_STATUS,
} from '../../constants/statuses';
import { AuditLog } from '../../models/AuditLog';
import { Booking } from '../../models/Booking';
import { Event } from '../../models/Event';
import { Membership } from '../../models/Membership';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { Review } from '../../models/Review';
import { Seat } from '../../models/Seat';
import { Space } from '../../models/Space';
import { Subscription } from '../../models/Subscription';
import { User } from '../../models/User';
import { AppError } from '../../utils/AppError';
import { BookingInvite } from './bookingInvite.model';
import { BookRequest } from './bookRequest.model';
import { EventRsvp } from './eventRsvp.model';
import { FavoriteSeat } from './favoriteSeat.model';
import { LOCKER_CODES, LockerReservation } from './lockerReservation.model';
import { LostFoundItem } from './lostFound.model';
import { PromoCode } from './promoCode.model';
import { PomodoroSession, StudyGoal } from './studyGoal.model';
import { StudyNote } from './studyNote.model';
import { StudentPreference } from './studentPreference.model';
import { SupportTicket } from './supportTicket.model';
import { WaitlistEntry } from './waitlist.model';

export const getStudentOverview = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();

  const [
    activeSubscription,
    latestSubscription,
    nextBooking,
    recentPayment,
    unreadNotifications,
    attendanceCounts,
  ] = await Promise.all([
    Subscription.findOne({
      user: userObjectId,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      endDate: { $gte: now },
    })
      .sort({ endDate: -1 })
      .populate('membership', 'name slug tagline priceMonthly currency accessHours'),
    Subscription.findOne({ user: userObjectId })
      .sort({ createdAt: -1 })
      .populate('membership', 'name slug tagline priceMonthly currency accessHours'),
    Booking.findOne({
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      endTime: { $gte: now },
    })
      .sort({ startTime: 1 })
      .populate('space', 'name floor category')
      .populate('seat', 'seatCode'),
    Payment.findOne({ user: userObjectId }).sort({ createdAt: -1 }),
    Notification.countDocuments({ user: userObjectId, isRead: false }),
    Booking.aggregate<{ _id: string; count: number }>([
      { $match: { user: userObjectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = attendanceCounts.reduce<Record<string, number>>((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  const subscription = activeSubscription || latestSubscription;
  const effectiveStatus =
    subscription &&
    subscription.status === SUBSCRIPTION_STATUS.ACTIVE &&
    subscription.endDate < now
      ? SUBSCRIPTION_STATUS.EXPIRED
      : subscription?.status || null;

  return {
    membership: subscription
      ? {
          id: subscription._id.toString(),
          status: effectiveStatus,
          startDate: subscription.startDate,
          endDate: subscription.endDate,
          autoRenew: subscription.autoRenew,
          plan: subscription.membership,
        }
      : null,
    nextBooking: nextBooking
      ? {
          id: nextBooking._id.toString(),
          startTime: nextBooking.startTime,
          endTime: nextBooking.endTime,
          status: nextBooking.status,
          space: nextBooking.space,
          seat: nextBooking.seat || null,
        }
      : null,
    recentPayment: recentPayment
      ? {
          id: recentPayment._id.toString(),
          amount: recentPayment.amount,
          currency: recentPayment.currency,
          method: recentPayment.method,
          status: recentPayment.status,
          transactionRef: recentPayment.transactionRef || null,
          paidAt: recentPayment.paidAt || null,
          createdAt: recentPayment.createdAt,
        }
      : null,
    attendance: {
      completed: countMap[BOOKING_STATUS.COMPLETED] || 0,
      checkedIn: countMap[BOOKING_STATUS.CHECKED_IN] || 0,
      upcoming: countMap[BOOKING_STATUS.CONFIRMED] || 0,
      noShow: countMap[BOOKING_STATUS.NO_SHOW] || 0,
      cancelled: countMap[BOOKING_STATUS.CANCELLED] || 0,
    },
    unreadNotifications,
  };
};

const getEffectiveSubscriptionStatus = (status: string, endDate: Date, now = new Date()) =>
  status === SUBSCRIPTION_STATUS.ACTIVE && endDate < now ? SUBSCRIPTION_STATUS.EXPIRED : status;

export const getMembershipAndPlans = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();

  const [activeSub, latestSub, plans] = await Promise.all([
    Subscription.findOne({
      user: userObjectId,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      endDate: { $gte: now },
    })
      .sort({ endDate: -1 })
      .populate('membership', 'name slug tagline description priceMonthly priceQuarterly currency features accessHours isPopular'),
    Subscription.findOne({ user: userObjectId })
      .sort({ createdAt: -1 })
      .populate('membership', 'name slug tagline description priceMonthly priceQuarterly currency features accessHours isPopular'),
    Membership.find({ status: MEMBERSHIP_STATUS.ACTIVE })
      .sort({ sortOrder: 1, priceMonthly: 1 })
      .select('name slug tagline description priceMonthly priceQuarterly currency features accessHours isPopular sortOrder'),
  ]);

  const current = activeSub || latestSub;
  return {
    currentSubscription: current
      ? {
          id: current._id.toString(),
          status: getEffectiveSubscriptionStatus(current.status, current.endDate, now),
          startDate: current.startDate,
          endDate: current.endDate,
          autoRenew: current.autoRenew,
          plan: current.membership,
          createdAt: current.createdAt,
        }
      : null,
    plans,
  };
};

export const getStudentSubscriptions = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();

  const subscriptions = await Subscription.find({ user: userObjectId })
    .sort({ createdAt: -1 })
    .populate('membership', 'name slug priceMonthly priceQuarterly currency accessHours');

  const subIds = subscriptions.map((s) => s._id);
  const payments = await Payment.find({
    user: userObjectId,
    subscription: { $in: subIds },
  }).sort({ createdAt: -1 });

  const paymentBySub = new Map<string, typeof payments[number]>();
  for (const p of payments) {
    const key = p.subscription?.toString();
    if (key && !paymentBySub.has(key)) {
      paymentBySub.set(key, p);
    }
  }

  return subscriptions.map((sub) => {
    const payment = paymentBySub.get(sub._id.toString());
    return {
      id: sub._id.toString(),
      status: getEffectiveSubscriptionStatus(sub.status, sub.endDate, now),
      startDate: sub.startDate,
      endDate: sub.endDate,
      autoRenew: sub.autoRenew,
      createdAt: sub.createdAt,
      plan: sub.membership,
      payment: payment
        ? {
            id: payment._id.toString(),
            amount: payment.amount,
            currency: payment.currency,
            method: payment.method,
            status: payment.status,
            transactionRef: payment.transactionRef || null,
            paidAt: payment.paidAt || null,
          }
        : null,
    };
  });
};

export const createSubscriptionRequest = async (
  userId: string,
  input: {
    membershipId: string;
    billingCycle: 'MONTHLY' | 'QUARTERLY';
    method: 'UPI' | 'CARD' | 'NET_BANKING' | 'CASH';
    autoRenew?: boolean;
    promoCode?: string;
  }
) => {
  const plan = await Membership.findOne({
    _id: input.membershipId,
    status: MEMBERSHIP_STATUS.ACTIVE,
  });

  if (!plan) {
    throw new AppError('Selected membership plan is unavailable.', 404);
  }

  // Strictly compute price, discount, and dates on the server; never trust client values.
  const isQuarterly = input.billingCycle === 'QUARTERLY';
  const baseAmount = isQuarterly
    ? (plan.priceQuarterly ?? plan.priceMonthly * 3)
    : plan.priceMonthly;
  let discountAmount = 0;
  let appliedPromo: string | null = null;

  if (input.promoCode) {
    const normalized = input.promoCode.trim().toUpperCase();
    const promo = await PromoCode.findOneAndUpdate(
      {
        code: normalized,
        isActive: true,
        expiresAt: { $gt: new Date() },
        $expr: { $lt: ['$usedCount', '$maxUses'] },
      },
      { $inc: { usedCount: 1 } },
      { new: true }
    );
    if (!promo) {
      throw new AppError('Invalid, expired, or exhausted promo code.', 400);
    }
    discountAmount = Math.round((baseAmount * promo.discountPercent) / 100);
    appliedPromo = promo.code;
  }

  const amount = Math.max(0, baseAmount - discountAmount);
  const durationDays = isQuarterly ? 90 : 30;

  const startDate = new Date();
  const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

  const subscription = await Subscription.create({
    user: new Types.ObjectId(userId),
    membership: plan._id,
    startDate,
    endDate,
    status: SUBSCRIPTION_STATUS.PENDING,
    autoRenew: Boolean(input.autoRenew),
  });

  const transactionRef = `TSC-SUB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const payment = await Payment.create({
    user: new Types.ObjectId(userId),
    subscription: subscription._id,
    amount,
    currency: plan.currency || 'INR',
    method: input.method,
    transactionRef,
    status: PAYMENT_STATUS.PENDING,
  });

  return {
    subscription: {
      id: subscription._id.toString(),
      status: subscription.status,
      startDate: subscription.startDate,
      endDate: subscription.endDate,
      autoRenew: subscription.autoRenew,
      plan: {
        id: plan._id.toString(),
        name: plan.name,
        slug: plan.slug,
      },
    },
    payment: {
      id: payment._id.toString(),
      amount: payment.amount,
      discountAmount,
      promoCode: appliedPromo,
      currency: payment.currency,
      method: payment.method,
      status: payment.status,
      transactionRef: payment.transactionRef,
    },
  };
};

const makeBookingRef = (id: string) => `TSC-BK-${id.slice(-6).toUpperCase()}`;

const assertValidTimeRange = (startTime: Date, endTime: Date) => {
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
    throw new AppError('Invalid booking time range.', 400);
  }
  if (endTime <= startTime) {
    throw new AppError('End time must be after start time.', 400);
  }
  if (startTime < new Date()) {
    throw new AppError('Booking start time must be in the future.', 400);
  }
  const durationHours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
  if (durationHours > 12) {
    throw new AppError('A single booking cannot exceed 12 hours.', 400);
  }
};

const assertActiveMembership = async (userObjectId: Types.ObjectId) => {
  const active = await Subscription.findOne({
    user: userObjectId,
    status: SUBSCRIPTION_STATUS.ACTIVE,
    endDate: { $gte: new Date() },
  });
  if (!active) {
    throw new AppError(
      'An active, non-expired membership is required to book a seat.',
      403
    );
  }
};

export const getStudentSpaces = async () => {
  return Space.find({ isActive: true })
    .sort({ name: 1 })
    .select('name slug category description capacity amenities hourlyRate floor imageUrl');
};

export const getSeatAvailability = async (
  spaceId: string,
  startIso: string,
  endIso: string
) => {
  const startTime = new Date(startIso);
  const endTime = new Date(endIso);
  if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
    throw new AppError('Invalid date/time slot.', 400);
  }

  const space = await Space.findOne({ _id: spaceId, isActive: true });
  if (!space) {
    throw new AppError('Selected space not found or inactive.', 404);
  }

  const [seats, overlappingBookings] = await Promise.all([
    Seat.find({ space: space._id }).sort({ seatCode: 1 }),
    Booking.find({
      space: space._id,
      seat: { $exists: true, $ne: null },
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    }).select('seat'),
  ]);

  const bookedSeatIds = new Set(
    overlappingBookings.map((b) => b.seat?.toString()).filter(Boolean) as string[]
  );

  const seatStates = seats.map((seat) => {
    const id = seat._id.toString();
    let availability: 'AVAILABLE' | 'BOOKED' | 'BLOCKED' | 'MAINTENANCE' = 'AVAILABLE';
    if (seat.status === SEAT_STATUS.MAINTENANCE) {
      availability = 'MAINTENANCE';
    } else if (seat.status === SEAT_STATUS.OCCUPIED || seat.status === SEAT_STATUS.RESERVED) {
      availability = 'BLOCKED';
    } else if (bookedSeatIds.has(id)) {
      availability = 'BOOKED';
    }

    return {
      id,
      seatCode: seat.seatCode,
      hasPowerOutlet: seat.hasPowerOutlet,
      isQuietZone: seat.isQuietZone,
      seatStatus: seat.status,
      availability,
    };
  });

  return {
    space: { id: space._id.toString(), name: space.name, floor: space.floor },
    slot: { startTime, endTime },
    seats: seatStates,
  };
};

export const createStudentBooking = async (
  userId: string,
  input: {
    spaceId: string;
    seatId: string;
    startTime: string;
    endTime: string;
    notes?: string;
  }
) => {
  const userObjectId = new Types.ObjectId(userId);
  const startTime = new Date(input.startTime);
  const endTime = new Date(input.endTime);
  assertValidTimeRange(startTime, endTime);
  await assertActiveMembership(userObjectId);

  const [space, seat] = await Promise.all([
    Space.findOne({ _id: input.spaceId, isActive: true }),
    Seat.findOne({ _id: input.seatId, space: input.spaceId }),
  ]);

  if (!space) throw new AppError('Space not found or inactive.', 404);
  if (!seat) throw new AppError('Seat not found in the selected space.', 404);
  if (seat.status !== SEAT_STATUS.AVAILABLE) {
    throw new AppError(`Seat ${seat.seatCode} is currently unavailable (${seat.status}).`, 409);
  }

  const [seatOverlap, userOverlap] = await Promise.all([
    Booking.findOne({
      seat: seat._id,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    }),
    Booking.findOne({
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    }),
  ]);

  if (seatOverlap) {
    throw new AppError(`Seat ${seat.seatCode} is already booked for this slot.`, 409);
  }
  if (userOverlap) {
    throw new AppError('You already have an overlapping booking during this time slot.', 409);
  }

  const booking = await Booking.create({
    user: userObjectId,
    space: space._id,
    seat: seat._id,
    startTime,
    endTime,
    status: BOOKING_STATUS.CONFIRMED,
    notes: input.notes,
  });

  const populated = await Booking.findById(booking._id)
    .populate('space', 'name floor category')
    .populate('seat', 'seatCode hasPowerOutlet isQuietZone');

  return {
    id: booking._id.toString(),
    reference: makeBookingRef(booking._id.toString()),
    status: populated!.status,
    startTime: populated!.startTime,
    endTime: populated!.endTime,
    notes: populated!.notes || null,
    space: populated!.space,
    seat: populated!.seat,
  };
};

export const getStudentBookings = async (userId: string, scope?: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();
  const filter: Record<string, unknown> = { user: userObjectId };

  if (scope === 'upcoming') {
    filter.status = { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] };
    filter.endTime = { $gte: now };
  } else if (scope === 'past') {
    filter.$or = [
      { status: { $in: [BOOKING_STATUS.COMPLETED, BOOKING_STATUS.NO_SHOW] } },
      { status: BOOKING_STATUS.CONFIRMED, endTime: { $lt: now } },
    ];
  } else if (scope === 'cancelled') {
    filter.status = BOOKING_STATUS.CANCELLED;
  }

  const bookings = await Booking.find(filter)
    .sort({ startTime: scope === 'upcoming' ? 1 : -1 })
    .populate('space', 'name floor category')
    .populate('seat', 'seatCode');

  return bookings.map((b) => ({
    id: b._id.toString(),
    reference: makeBookingRef(b._id.toString()),
    status: b.status,
    startTime: b.startTime,
    endTime: b.endTime,
    notes: b.notes || null,
    space: b.space,
    seat: b.seat || null,
    canModify: b.status === BOOKING_STATUS.CONFIRMED && b.startTime > now,
    createdAt: b.createdAt,
  }));
};

export const rescheduleStudentBooking = async (
  userId: string,
  bookingId: string,
  input: { startTime: string; endTime: string; notes?: string }
) => {
  const userObjectId = new Types.ObjectId(userId);
  const booking = await Booking.findOne({ _id: bookingId, user: userObjectId });
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }
  const now = new Date();
  if (booking.status !== BOOKING_STATUS.CONFIRMED || booking.startTime <= now) {
    throw new AppError('Only upcoming confirmed bookings can be rescheduled.', 400);
  }

  const startTime = new Date(input.startTime);
  const endTime = new Date(input.endTime);
  assertValidTimeRange(startTime, endTime);
  await assertActiveMembership(userObjectId);

  const [seatOverlap, userOverlap] = await Promise.all([
    booking.seat
      ? Booking.findOne({
          _id: { $ne: booking._id },
          seat: booking.seat,
          status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
          startTime: { $lt: endTime },
          endTime: { $gt: startTime },
        })
      : Promise.resolve(null),
    Booking.findOne({
      _id: { $ne: booking._id },
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    }),
  ]);

  if (seatOverlap) {
    throw new AppError('This seat is already booked for the requested time slot.', 409);
  }
  if (userOverlap) {
    throw new AppError('You already have another overlapping booking for this slot.', 409);
  }

  booking.startTime = startTime;
  booking.endTime = endTime;
  if (input.notes !== undefined) booking.notes = input.notes;
  await booking.save();

  const populated = await Booking.findById(booking._id)
    .populate('space', 'name floor category')
    .populate('seat', 'seatCode');

  return {
    id: booking._id.toString(),
    reference: makeBookingRef(booking._id.toString()),
    status: populated!.status,
    startTime: populated!.startTime,
    endTime: populated!.endTime,
    notes: populated!.notes || null,
    space: populated!.space,
    seat: populated!.seat || null,
  };
};

export const cancelStudentBooking = async (userId: string, bookingId: string) => {
  const booking = await Booking.findOne({
    _id: bookingId,
    user: new Types.ObjectId(userId),
  });
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }
  if (booking.status !== BOOKING_STATUS.CONFIRMED || booking.startTime <= new Date()) {
    throw new AppError('Only upcoming confirmed bookings can be cancelled.', 400);
  }

  booking.status = BOOKING_STATUS.CANCELLED;
  await booking.save();

  // Notify waitlisted students for overlapping slots in the same space
  const waiters = await WaitlistEntry.find({
    space: booking.space,
    status: 'WAITING',
    startTime: { $lt: booking.endTime },
    endTime: { $gt: booking.startTime },
  });
  if (waiters.length > 0) {
    await Notification.insertMany(
      waiters.map((w) => ({
        user: w.user,
        title: 'Seat Opened Up',
        message: `A seat just became available for your waitlisted slot starting ${booking.startTime.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.`,
        type: 'SUCCESS',
        link: '/dashboard/student?tab=bookings',
      }))
    );
    await WaitlistEntry.updateMany(
      { _id: { $in: waiters.map((w) => w._id) } },
      { status: 'NOTIFIED' }
    );
  }

  return {
    id: booking._id.toString(),
    reference: makeBookingRef(booking._id.toString()),
    status: booking.status,
  };
};

const makeReceiptNumber = (paymentId: string) =>
  `TSC-RCP-${paymentId.slice(-6).toUpperCase()}`;

export const getStudentPayments = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const payments = await Payment.find({ user: userObjectId })
    .sort({ createdAt: -1 })
    .populate({
      path: 'subscription',
      select: 'startDate endDate status membership',
      populate: { path: 'membership', select: 'name slug' },
    })
    .populate({
      path: 'booking',
      select: 'startTime endTime status space',
      populate: { path: 'space', select: 'name' },
    });

  return payments.map((p) => ({
    id: p._id.toString(),
    amount: p.amount,
    currency: p.currency,
    method: p.method,
    status: p.status,
    transactionRef: p.transactionRef || null,
    paidAt: p.paidAt || null,
    createdAt: p.createdAt,
    subscription: p.subscription || null,
    booking: p.booking || null,
    needsSupport: p.status === PAYMENT_STATUS.FAILED || p.status === PAYMENT_STATUS.PENDING,
  }));
};

export const getStudentReceipt = async (userId: string, paymentId: string) => {
  const payment = await Payment.findOne({
    _id: paymentId,
    user: new Types.ObjectId(userId),
  })
    .populate('user', 'fullName email phone institution')
    .populate({
      path: 'subscription',
      select: 'startDate endDate status membership',
      populate: { path: 'membership', select: 'name slug accessHours' },
    })
    .populate({
      path: 'booking',
      select: 'startTime endTime status space seat',
      populate: [
        { path: 'space', select: 'name floor' },
        { path: 'seat', select: 'seatCode' },
      ],
    });

  if (!payment) {
    throw new AppError('Receipt not found.', 404);
  }

  const sub = payment.subscription as unknown as
    | { membership?: { name?: string }; startDate?: Date; endDate?: Date }
    | undefined;
  const bk = payment.booking as unknown as
    | { space?: { name?: string }; seat?: { seatCode?: string }; startTime?: Date }
    | undefined;
  const itemLabel = sub?.membership?.name
    ? `Membership: ${sub.membership.name}`
    : bk?.space?.name
      ? `Seat Booking: ${bk.space.name}${bk.seat?.seatCode ? ` (${bk.seat.seatCode})` : ''}`
      : 'Study Club Payment';

  return {
    receiptNumber: makeReceiptNumber(payment._id.toString()),
    issuedAt: new Date().toISOString(),
    organization: 'THE STUDY CLUB',
    payment: {
      id: payment._id.toString(),
      item: itemLabel,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.method,
      status: payment.status,
      transactionRef: payment.transactionRef || null,
      paidAt: payment.paidAt || null,
      createdAt: payment.createdAt,
    },
    customer: payment.user,
    supportNote:
      payment.status === PAYMENT_STATUS.FAILED || payment.status === PAYMENT_STATUS.PENDING
        ? 'Contact support via /contact with your transaction reference.'
        : null,
  };
};

export const getStudentAttendance = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const bookings = await Booking.find({
    user: userObjectId,
    status: {
      $in: [
        BOOKING_STATUS.CHECKED_IN,
        BOOKING_STATUS.COMPLETED,
        BOOKING_STATUS.NO_SHOW,
        BOOKING_STATUS.CANCELLED,
      ],
    },
  })
    .sort({ startTime: -1 })
    .limit(50)
    .populate('space', 'name floor category')
    .populate('seat', 'seatCode');

  const summary = {
    totalSessions: 0,
    completed: 0,
    checkedIn: 0,
    noShow: 0,
    cancelled: 0,
    totalHours: 0,
  };

  const history = bookings.map((b) => {
    const durationHours = Math.max(
      0,
      Math.round(((b.endTime.getTime() - b.startTime.getTime()) / (1000 * 60 * 60)) * 10) / 10
    );

    if (b.status === BOOKING_STATUS.COMPLETED) {
      summary.completed += 1;
      summary.totalSessions += 1;
      summary.totalHours += durationHours;
    } else if (b.status === BOOKING_STATUS.CHECKED_IN) {
      summary.checkedIn += 1;
      summary.totalSessions += 1;
      summary.totalHours += durationHours;
    } else if (b.status === BOOKING_STATUS.NO_SHOW) {
      summary.noShow += 1;
    } else if (b.status === BOOKING_STATUS.CANCELLED) {
      summary.cancelled += 1;
    }

    return {
      id: b._id.toString(),
      reference: makeBookingRef(b._id.toString()),
      status: b.status,
      checkInTime: b.status === BOOKING_STATUS.CHECKED_IN || b.status === BOOKING_STATUS.COMPLETED ? b.startTime : null,
      checkOutTime: b.status === BOOKING_STATUS.COMPLETED ? b.endTime : null,
      durationHours,
      space: b.space,
      seat: b.seat || null,
    };
  });

  summary.totalHours = Math.round(summary.totalHours * 10) / 10;

  return { summary, history };
};

export const getStudentNotifications = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: userObjectId }).sort({ createdAt: -1 }).limit(100),
    Notification.countDocuments({ user: userObjectId, isRead: false }),
  ]);

  return {
    unreadCount,
    notifications: notifications.map((n) => ({
      id: n._id.toString(),
      title: n.title,
      message: n.message,
      type: n.type,
      isRead: n.isRead,
      link: n.link || null,
      createdAt: n.createdAt,
    })),
  };
};

export const markNotificationRead = async (userId: string, notificationId: string) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: new Types.ObjectId(userId) },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }

  return {
    id: notification._id.toString(),
    isRead: notification.isRead,
  };
};

export const markAllNotificationsRead = async (userId: string) => {
  const result = await Notification.updateMany(
    { user: new Types.ObjectId(userId), isRead: false },
    { isRead: true }
  );
  return { updatedCount: result.modifiedCount };
};

export const getStudentEvents = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const events = await Event.find({
    status: { $in: [EVENT_STATUS.UPCOMING, EVENT_STATUS.ONGOING, EVENT_STATUS.COMPLETED] },
  })
    .sort({ date: 1 })
    .limit(50);

  const eventIds = events.map((e) => e._id);
  const [counts, myRsvps] = await Promise.all([
    EventRsvp.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { event: { $in: eventIds }, status: { $in: ['CONFIRMED', 'ATTENDED'] } } },
      { $group: { _id: '$event', count: { $sum: 1 } } },
    ]),
    EventRsvp.find({ event: { $in: eventIds }, user: userObjectId }),
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
  const rsvpMap = new Map(myRsvps.map((r) => [r.event.toString(), r.status]));

  return events.map((e) => {
    const id = e._id.toString();
    const rsvpCount = countMap.get(id) || 0;
    const myStatus = rsvpMap.get(id) || null;
    return {
      id,
      title: e.title,
      slug: e.slug,
      description: e.description,
      category: e.category,
      speaker: e.speaker || null,
      date: e.date,
      location: e.location,
      capacity: e.capacity,
      seatsLeft: Math.max(0, e.capacity - rsvpCount),
      isFree: e.isFree,
      price: e.price,
      status: e.status,
      myRsvpStatus: myStatus,
      isRegistered: myStatus === 'CONFIRMED' || myStatus === 'ATTENDED',
    };
  });
};

export const rsvpStudentEvent = async (userId: string, eventId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const event = await Event.findById(eventId);
  if (!event) throw new AppError('Event not found.', 404);
  if (event.status !== EVENT_STATUS.UPCOMING && event.status !== EVENT_STATUS.ONGOING) {
    throw new AppError('Registration is closed for this event.', 400);
  }

  const existing = await EventRsvp.findOne({ event: event._id, user: userObjectId });
  if (existing && (existing.status === 'CONFIRMED' || existing.status === 'ATTENDED')) {
    return { eventId, status: existing.status };
  }

  const confirmedCount = await EventRsvp.countDocuments({
    event: event._id,
    status: { $in: ['CONFIRMED', 'ATTENDED'] },
  });
  if (confirmedCount >= event.capacity) {
    throw new AppError('This event is already at full capacity.', 409);
  }

  const rsvp = existing
    ? await EventRsvp.findByIdAndUpdate(existing._id, { status: 'CONFIRMED' }, { new: true })
    : await EventRsvp.create({ event: event._id, user: userObjectId, status: 'CONFIRMED' });

  return {
    eventId,
    status: rsvp!.status,
    title: event.title,
    date: event.date,
  };
};

export const cancelStudentEventRsvp = async (userId: string, eventId: string) => {
  const rsvp = await EventRsvp.findOneAndUpdate(
    {
      event: new Types.ObjectId(eventId),
      user: new Types.ObjectId(userId),
      status: 'CONFIRMED',
    },
    { status: 'CANCELLED' },
    { new: true }
  );
  if (!rsvp) {
    throw new AppError('Active RSVP not found for this event.', 404);
  }
  return { eventId, status: rsvp.status };
};

export const getStudentDigitalPass = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();

  const [activeSub, nextBooking] = await Promise.all([
    Subscription.findOne({
      user: userObjectId,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      endDate: { $gte: now },
    })
      .sort({ endDate: -1 })
      .populate('membership', 'name accessHours'),
    Booking.findOne({
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      endTime: { $gte: now },
    })
      .sort({ startTime: 1 })
      .populate('space', 'name floor')
      .populate('seat', 'seatCode'),
  ]);

  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const passCode = `TSC-PASS-${userId.slice(-6).toUpperCase()}`;
  const bookingRef = nextBooking ? makeBookingRef(nextBooking._id.toString()) : null;
  const payload = `${passCode}|${userId}|${bookingRef || 'NONE'}|${expiresAt}`;
  const signature = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(payload)
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();

  return {
    passCode,
    signedToken: `${payload}|${signature}`,
    signature,
    issuedAt,
    expiresAt,
    isActiveMember: Boolean(activeSub),
    membership: activeSub
      ? {
          status: activeSub.status,
          endDate: activeSub.endDate,
          plan: activeSub.membership,
        }
      : null,
    nextBooking: nextBooking
      ? {
          reference: bookingRef,
          status: nextBooking.status,
          startTime: nextBooking.startTime,
          endTime: nextBooking.endTime,
          space: nextBooking.space,
          seat: nextBooking.seat || null,
        }
      : null,
  };
};

export const getFavoriteSeats = async (userId: string) => {
  const favorites = await FavoriteSeat.find({ user: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .populate('space', 'name floor category')
    .populate('seat', 'seatCode hasPowerOutlet isQuietZone status');

  return favorites.map((f) => ({
    id: f._id.toString(),
    space: f.space,
    seat: f.seat,
  }));
};

export const addFavoriteSeat = async (userId: string, seatId: string) => {
  const seat = await Seat.findById(seatId);
  if (!seat) throw new AppError('Seat not found.', 404);

  const fav = await FavoriteSeat.findOneAndUpdate(
    { user: new Types.ObjectId(userId), seat: seat._id },
    { user: new Types.ObjectId(userId), space: seat.space, seat: seat._id },
    { upsert: true, new: true }
  );

  return { id: fav._id.toString(), seatId: seat._id.toString(), spaceId: seat.space.toString() };
};

export const removeFavoriteSeat = async (userId: string, seatId: string) => {
  await FavoriteSeat.findOneAndDelete({
    user: new Types.ObjectId(userId),
    seat: new Types.ObjectId(seatId),
  });
  return { seatId, removed: true };
};

export const getWaitlist = async (userId: string) => {
  const entries = await WaitlistEntry.find({
    user: new Types.ObjectId(userId),
    status: { $in: ['WAITING', 'NOTIFIED'] },
  })
    .sort({ startTime: 1 })
    .populate('space', 'name floor');

  return entries.map((e) => ({
    id: e._id.toString(),
    space: e.space,
    startTime: e.startTime,
    endTime: e.endTime,
    status: e.status,
    createdAt: e.createdAt,
  }));
};

export const joinWaitlist = async (
  userId: string,
  input: { spaceId: string; startTime: string; endTime: string }
) => {
  const startTime = new Date(input.startTime);
  const endTime = new Date(input.endTime);
  assertValidTimeRange(startTime, endTime);

  const space = await Space.findOne({ _id: input.spaceId, isActive: true });
  if (!space) throw new AppError('Space not found or inactive.', 404);

  const existing = await WaitlistEntry.findOne({
    user: new Types.ObjectId(userId),
    space: space._id,
    startTime,
    endTime,
    status: 'WAITING',
  });
  if (existing) {
    return { id: existing._id.toString(), status: existing.status, startTime, endTime };
  }

  const entry = await WaitlistEntry.create({
    user: new Types.ObjectId(userId),
    space: space._id,
    startTime,
    endTime,
    status: 'WAITING',
  });
  return { id: entry._id.toString(), status: entry.status, startTime, endTime };
};

export const leaveWaitlist = async (userId: string, id: string) => {
  const entry = await WaitlistEntry.findOneAndUpdate(
    { _id: id, user: new Types.ObjectId(userId), status: { $in: ['WAITING', 'NOTIFIED'] } },
    { status: 'CANCELLED' },
    { new: true }
  );
  if (!entry) throw new AppError('Waitlist entry not found.', 404);
  return { id: entry._id.toString(), status: entry.status };
};

export const getStudyInsights = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();
  const since = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  const sessions = await Booking.find({
    user: userObjectId,
    status: { $in: [BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CHECKED_IN] },
    startTime: { $gte: since },
  }).sort({ startTime: 1 });

  const dayKey = (d: Date) => d.toISOString().slice(0, 10);
  const activeDays = new Set<string>();
  const hoursByDay = new Map<string, number>();
  const hoursByBucket: Record<string, number> = {
    Morning: 0,
    Midday: 0,
    Afternoon: 0,
    Evening: 0,
  };

  let hoursLast30d = 0;
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  for (const s of sessions) {
    const duration = Math.max(0, (s.endTime.getTime() - s.startTime.getTime()) / (1000 * 60 * 60));
    const dk = dayKey(s.startTime);
    activeDays.add(dk);
    hoursByDay.set(dk, (hoursByDay.get(dk) || 0) + duration);
    if (s.startTime >= thirtyDaysAgo) hoursLast30d += duration;

    const hr = s.startTime.getHours();
    if (hr < 11) hoursByBucket.Morning += duration;
    else if (hr < 15) hoursByBucket.Midday += duration;
    else if (hr < 19) hoursByBucket.Afternoon += duration;
    else hoursByBucket.Evening += duration;
  }

  // Current streak ending today or yesterday
  let currentStreak = 0;
  const cursor = new Date(now);
  if (!activeDays.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(dayKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak
  const sortedDays = Array.from(activeDays).sort();
  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedDays.length; i += 1) {
    if (i === 0) {
      running = 1;
    } else {
      const prev = new Date(`${sortedDays[i - 1]}T00:00:00Z`).getTime();
      const curr = new Date(`${sortedDays[i]}T00:00:00Z`).getTime();
      running = curr - prev === 86400000 ? running + 1 : 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  // Last 7 days bar series
  const weeklySeries: Array<{ date: string; label: string; hours: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dk = dayKey(d);
    weeklySeries.push({
      date: dk,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      hours: Math.round((hoursByDay.get(dk) || 0) * 10) / 10,
    });
  }

  const peakEntry = Object.entries(hoursByBucket).sort((a, b) => b[1] - a[1])[0];
  const peakSlot = peakEntry && peakEntry[1] > 0 ? peakEntry[0] : null;

  return {
    currentStreak,
    longestStreak,
    hoursLast30d: Math.round(hoursLast30d * 10) / 10,
    sessionsLast90d: sessions.length,
    peakSlot,
    weeklySeries,
  };
};

export const getStudentReviews = async (userId: string) => {
  const reviews = await Review.find({ user: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .populate('space', 'name floor');

  return reviews.map((r) => ({
    id: r._id.toString(),
    space: r.space || null,
    rating: r.rating,
    comment: r.comment,
    isApproved: r.isApproved,
    createdAt: r.createdAt,
  }));
};

export const createStudentReview = async (
  userId: string,
  input: { spaceId?: string; rating: number; comment: string }
) => {
  if (input.spaceId) {
    const space = await Space.findById(input.spaceId);
    if (!space) throw new AppError('Selected space not found.', 404);
  }

  // Always force isApproved=false so only moderators/admins approve reviews.
  const review = await Review.create({
    user: new Types.ObjectId(userId),
    space: input.spaceId ? new Types.ObjectId(input.spaceId) : undefined,
    rating: input.rating,
    comment: input.comment,
    isApproved: false,
  });

  const populated = await Review.findById(review._id).populate('space', 'name floor');
  return {
    id: review._id.toString(),
    space: populated?.space || null,
    rating: review.rating,
    comment: review.comment,
    isApproved: review.isApproved,
    createdAt: review.createdAt,
  };
};

export const deleteStudentReview = async (userId: string, reviewId: string) => {
  const deleted = await Review.findOneAndDelete({
    _id: reviewId,
    user: new Types.ObjectId(userId),
  });
  if (!deleted) throw new AppError('Review not found.', 404);
  return { id: deleted._id.toString(), deleted: true };
};

const makeTicketRef = (id: string) => `TSC-TKT-${id.slice(-6).toUpperCase()}`;

export const getSupportTickets = async (userId: string) => {
  const tickets = await SupportTicket.find({ user: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(50);

  return tickets.map((t) => ({
    id: t._id.toString(),
    reference: makeTicketRef(t._id.toString()),
    category: t.category,
    subject: t.subject,
    message: t.message,
    paymentRef: t.paymentRef || null,
    status: t.status,
    createdAt: t.createdAt,
  }));
};

export const createSupportTicket = async (
  userId: string,
  input: {
    category: 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER';
    subject: string;
    message: string;
    paymentRef?: string;
  }
) => {
  // Status is strictly server-set to OPEN.
  const ticket = await SupportTicket.create({
    user: new Types.ObjectId(userId),
    category: input.category,
    subject: input.subject,
    message: input.message,
    paymentRef: input.paymentRef || undefined,
    status: 'OPEN',
  });

  return {
    id: ticket._id.toString(),
    reference: makeTicketRef(ticket._id.toString()),
    category: ticket.category,
    subject: ticket.subject,
    message: ticket.message,
    paymentRef: ticket.paymentRef || null,
    status: ticket.status,
    createdAt: ticket.createdAt,
  };
};

export const closeSupportTicket = async (userId: string, ticketId: string) => {
  const ticket = await SupportTicket.findOneAndUpdate(
    { _id: ticketId, user: new Types.ObjectId(userId) },
    { status: 'CLOSED' },
    { new: true }
  );
  if (!ticket) throw new AppError('Support ticket not found.', 404);
  return { id: ticket._id.toString(), status: ticket.status };
};

export const toggleSubscriptionAutoRenew = async (
  userId: string,
  subscriptionId: string,
  autoRenew: boolean
) => {
  const sub = await Subscription.findOneAndUpdate(
    { _id: subscriptionId, user: new Types.ObjectId(userId) },
    { autoRenew },
    { new: true }
  );
  if (!sub) throw new AppError('Subscription not found.', 404);
  return { id: sub._id.toString(), autoRenew: sub.autoRenew };
};

export const getStudentPreferences = async (userId: string) => {
  const pref = await StudentPreference.findOne({ user: new Types.ObjectId(userId) });
  return {
    bookingReminders: pref?.bookingReminders ?? true,
    expiryAlerts: pref?.expiryAlerts ?? true,
    announcements: pref?.announcements ?? true,
    emailDigest: pref?.emailDigest ?? false,
  };
};

export const updateStudentPreferences = async (
  userId: string,
  input: {
    bookingReminders?: boolean;
    expiryAlerts?: boolean;
    announcements?: boolean;
    emailDigest?: boolean;
  }
) => {
  const updates: Record<string, boolean> = {};
  if (input.bookingReminders !== undefined) updates.bookingReminders = input.bookingReminders;
  if (input.expiryAlerts !== undefined) updates.expiryAlerts = input.expiryAlerts;
  if (input.announcements !== undefined) updates.announcements = input.announcements;
  if (input.emailDigest !== undefined) updates.emailDigest = input.emailDigest;

  const pref = await StudentPreference.findOneAndUpdate(
    { user: new Types.ObjectId(userId) },
    { $set: updates },
    { upsert: true, new: true }
  );

  return {
    bookingReminders: pref.bookingReminders,
    expiryAlerts: pref.expiryAlerts,
    announcements: pref.announcements,
    emailDigest: pref.emailDigest,
  };
};

export const getStudentReferral = async (userId: string) => {
  const code = `TSC-REF-${userId.slice(-6).toUpperCase()}`;
  return {
    referralCode: code,
    shareMessage: `Join THE STUDY CLUB with my referral code ${code} for student workspace access!`,
  };
};

export const exportStudentPaymentsCsv = async (userId: string) => {
  const payments = await getStudentPayments(userId);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const header = [
    'Date',
    'Reference',
    'Item',
    'Method',
    'Status',
    'TaxableAmount',
    'CGST_9%',
    'SGST_9%',
    'TotalAmount',
    'Currency',
  ].join(',');

  const rows = payments.map((p) => {
    const sub = p.subscription as unknown as { membership?: { name?: string } } | null;
    const bk = p.booking as unknown as { space?: { name?: string } } | null;
    const item = sub?.membership?.name || bk?.space?.name || 'Study Club Payment';
    const total = Number(p.amount) || 0;
    const taxable = Math.round((total / 1.18) * 100) / 100;
    const halfTax = Math.round(((total - taxable) / 2) * 100) / 100;

    return [
      new Date(p.createdAt).toISOString().slice(0, 10),
      p.transactionRef || '',
      item,
      p.method,
      p.status,
      taxable.toFixed(2),
      halfTax.toFixed(2),
      halfTax.toFixed(2),
      total.toFixed(2),
      p.currency,
    ]
      .map(esc)
      .join(',');
  });

  return [header, ...rows].join('\n');
};

export const getStudyGoalsProgress = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfWeek.getDate() - 6);

  const [goal, pomodoros, bookings] = await Promise.all([
    StudyGoal.findOne({ user: userObjectId }),
    PomodoroSession.find({ user: userObjectId, completedAt: { $gte: startOfWeek } }).sort({
      completedAt: -1,
    }),
    Booking.find({
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $gte: startOfWeek },
    }),
  ]);

  let todayMinutes = 0;
  let weekMinutes = 0;
  for (const p of pomodoros) {
    weekMinutes += p.durationMinutes;
    if (p.completedAt >= startOfDay) todayMinutes += p.durationMinutes;
  }
  for (const b of bookings) {
    const mins = Math.max(0, (b.endTime.getTime() - b.startTime.getTime()) / 60000);
    weekMinutes += mins;
    if (b.startTime >= startOfDay) todayMinutes += mins;
  }

  return {
    dailyTargetHours: goal?.dailyTargetHours ?? 4,
    weeklyTargetHours: goal?.weeklyTargetHours ?? 20,
    todayHours: Math.round((todayMinutes / 60) * 10) / 10,
    weekHours: Math.round((weekMinutes / 60) * 10) / 10,
    recentSessions: pomodoros.slice(0, 10).map((p) => ({
      id: p._id.toString(),
      label: p.label,
      durationMinutes: p.durationMinutes,
      completedAt: p.completedAt,
    })),
  };
};

export const updateStudyGoals = async (
  userId: string,
  input: { dailyTargetHours?: number; weeklyTargetHours?: number }
) => {
  const updates: Record<string, number> = {};
  if (input.dailyTargetHours !== undefined) updates.dailyTargetHours = input.dailyTargetHours;
  if (input.weeklyTargetHours !== undefined) updates.weeklyTargetHours = input.weeklyTargetHours;

  await StudyGoal.findOneAndUpdate(
    { user: new Types.ObjectId(userId) },
    { $set: updates },
    { upsert: true, new: true }
  );
  return getStudyGoalsProgress(userId);
};

export const logPomodoroSession = async (
  userId: string,
  input: { label?: string; durationMinutes: number }
) => {
  await PomodoroSession.create({
    user: new Types.ObjectId(userId),
    label: input.label?.trim() || 'Focus Session',
    durationMinutes: input.durationMinutes,
    completedAt: new Date(),
  });
  return getStudyGoalsProgress(userId);
};

export const getLockersOverview = async (userId: string) => {
  const now = new Date();
  const active = await LockerReservation.find({ status: 'ACTIVE', endDate: { $gte: now } });
  const activeMap = new Map(active.map((r) => [r.lockerCode, r]));

  const lockers = LOCKER_CODES.map((code) => {
    const resv = activeMap.get(code);
    const isMine = resv?.user.toString() === userId;
    return {
      code,
      status: !resv ? 'AVAILABLE' : isMine ? 'MINE' : 'RESERVED',
      reservationId: isMine ? resv!._id.toString() : null,
      endDate: resv && isMine ? resv.endDate : null,
    };
  });

  const myReservations = active
    .filter((r) => r.user.toString() === userId)
    .map((r) => ({
      id: r._id.toString(),
      lockerCode: r.lockerCode,
      startDate: r.startDate,
      endDate: r.endDate,
      status: r.status,
    }));

  return { lockers, myReservations };
};

export const reserveLocker = async (userId: string, lockerCode: string, days: number) => {
  const userObjectId = new Types.ObjectId(userId);
  await assertActiveMembership(userObjectId);

  const code = lockerCode.trim().toUpperCase();
  const now = new Date();
  const conflict = await LockerReservation.findOne({
    lockerCode: code,
    status: 'ACTIVE',
    endDate: { $gte: now },
  });
  if (conflict) throw new AppError(`Locker ${code} is already reserved.`, 409);

  const endDate = new Date(now.getTime() + days * 86400000);
  const resv = await LockerReservation.create({
    user: userObjectId,
    lockerCode: code,
    startDate: now,
    endDate,
    status: 'ACTIVE',
  });

  return {
    id: resv._id.toString(),
    lockerCode: resv.lockerCode,
    startDate: resv.startDate,
    endDate: resv.endDate,
    status: resv.status,
  };
};

export const cancelLockerReservation = async (userId: string, id: string) => {
  const resv = await LockerReservation.findOneAndUpdate(
    { _id: id, user: new Types.ObjectId(userId), status: 'ACTIVE' },
    { status: 'CANCELLED' },
    { new: true }
  );
  if (!resv) throw new AppError('Locker reservation not found.', 404);
  return { id: resv._id.toString(), status: resv.status };
};

export const inviteBuddyToBooking = async (userId: string, bookingId: string, email: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const normalizedEmail = email.trim().toLowerCase();

  const booking = await Booking.findOne({ _id: bookingId, user: userObjectId }).populate('space', 'name');
  if (!booking) throw new AppError('Booking not found.', 404);
  if (booking.status !== BOOKING_STATUS.CONFIRMED || booking.endTime <= new Date()) {
    throw new AppError('You can only invite buddies to active upcoming bookings.', 400);
  }

  const host = await User.findById(userObjectId).select('fullName email');
  if (host?.email === normalizedEmail) {
    throw new AppError('You cannot invite yourself.', 400);
  }

  const invitee = await User.findOne({ email: normalizedEmail }).select('_id fullName');

  const invite = await BookingInvite.findOneAndUpdate(
    { booking: booking._id, inviteeEmail: normalizedEmail },
    {
      booking: booking._id,
      host: userObjectId,
      inviteeEmail: normalizedEmail,
      inviteeUser: invitee?._id,
      status: 'PENDING',
    },
    { upsert: true, new: true }
  );

  if (invitee) {
    const spaceName = (booking.space as unknown as { name?: string })?.name || 'Study Club';
    await Notification.create({
      user: invitee._id,
      title: 'Study Buddy Invite',
      message: `${host?.fullName || 'A peer'} invited you to join ${spaceName} on ${booking.startTime.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.`,
      type: 'INFO',
      link: '/dashboard/student?tab=bookings',
    });
  }

  return {
    id: invite._id.toString(),
    bookingId: booking._id.toString(),
    inviteeEmail: invite.inviteeEmail,
    status: invite.status,
  };
};

export const getMyBookingInvites = async (userId: string) => {
  const user = await User.findById(userId).select('email');
  if (!user) throw new AppError('User not found.', 404);

  const [incoming, sent] = await Promise.all([
    BookingInvite.find({
      $or: [{ inviteeUser: new Types.ObjectId(userId) }, { inviteeEmail: user.email }],
    })
      .sort({ createdAt: -1 })
      .populate('host', 'fullName email')
      .populate({
        path: 'booking',
        select: 'startTime endTime space seat status',
        populate: [
          { path: 'space', select: 'name floor' },
          { path: 'seat', select: 'seatCode' },
        ],
      }),
    BookingInvite.find({ host: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .populate('booking', 'startTime endTime'),
  ]);

  return {
    incoming: incoming.map((i) => ({
      id: i._id.toString(),
      status: i.status,
      host: i.host,
      booking: i.booking,
      createdAt: i.createdAt,
    })),
    sent: sent.map((i) => ({
      id: i._id.toString(),
      inviteeEmail: i.inviteeEmail,
      status: i.status,
      booking: i.booking,
      createdAt: i.createdAt,
    })),
  };
};

export const respondToBookingInvite = async (
  userId: string,
  inviteId: string,
  status: 'ACCEPTED' | 'DECLINED'
) => {
  const user = await User.findById(userId).select('email');
  if (!user) throw new AppError('User not found.', 404);

  const invite = await BookingInvite.findOneAndUpdate(
    {
      _id: inviteId,
      $or: [{ inviteeUser: new Types.ObjectId(userId) }, { inviteeEmail: user.email }],
    },
    { status, inviteeUser: new Types.ObjectId(userId) },
    { new: true }
  );
  if (!invite) throw new AppError('Invite not found.', 404);
  return { id: invite._id.toString(), status: invite.status };
};

export const getLostFoundItems = async (userId: string) => {
  const items = await LostFoundItem.find({
    $or: [{ status: 'OPEN' }, { reporter: new Types.ObjectId(userId) }],
  })
    .sort({ createdAt: -1 })
    .limit(50);

  // Never leak other students' email/phone on the public club board.
  return items.map((item) => ({
    id: item._id.toString(),
    kind: item.kind,
    title: item.title,
    description: item.description,
    location: item.location,
    status: item.status,
    isOwner: item.reporter.toString() === userId,
    createdAt: item.createdAt,
  }));
};

export const createLostFoundItem = async (
  userId: string,
  input: { kind: 'LOST' | 'FOUND'; title: string; description: string; location: string }
) => {
  const item = await LostFoundItem.create({
    reporter: new Types.ObjectId(userId),
    kind: input.kind,
    title: input.title,
    description: input.description,
    location: input.location,
    status: 'OPEN',
  });
  return {
    id: item._id.toString(),
    kind: item.kind,
    title: item.title,
    description: item.description,
    location: item.location,
    status: item.status,
    isOwner: true,
    createdAt: item.createdAt,
  };
};

export const resolveLostFoundItem = async (userId: string, id: string) => {
  const item = await LostFoundItem.findOneAndUpdate(
    { _id: id, reporter: new Types.ObjectId(userId) },
    { status: 'RESOLVED' },
    { new: true }
  );
  if (!item) throw new AppError('Lost & found item not found.', 404);
  return { id: item._id.toString(), status: item.status };
};

export const getStudentBookRequests = async (userId: string) => {
  const requests = await BookRequest.find({ user: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(50);

  return requests.map((r) => ({
    id: r._id.toString(),
    title: r.title,
    author: r.author || null,
    category: r.category,
    notes: r.notes || null,
    status: r.status,
    createdAt: r.createdAt,
  }));
};

export const createStudentBookRequest = async (
  userId: string,
  input: { title: string; author?: string; category?: string; notes?: string }
) => {
  const req = await BookRequest.create({
    user: new Types.ObjectId(userId),
    title: input.title,
    author: input.author || undefined,
    category: input.category || 'General',
    notes: input.notes || undefined,
    status: 'REQUESTED',
  });
  return {
    id: req._id.toString(),
    title: req.title,
    author: req.author || null,
    category: req.category,
    notes: req.notes || null,
    status: req.status,
    createdAt: req.createdAt,
  };
};

export const cancelStudentBookRequest = async (userId: string, id: string) => {
  const updated = await BookRequest.findOneAndUpdate(
    { _id: id, user: new Types.ObjectId(userId), status: 'REQUESTED' },
    { status: 'CANCELLED' },
    { new: true }
  );
  if (!updated) throw new AppError('Pending book request not found.', 404);
  return { id: updated._id.toString(), status: updated.status };
};

export const getStudentAchievements = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const [insights, completedCount, eventCount, reviewCount, pomodoroCount] = await Promise.all([
    getStudyInsights(userId),
    Booking.countDocuments({
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CHECKED_IN] },
    }),
    EventRsvp.countDocuments({ user: userObjectId, status: { $in: ['CONFIRMED', 'ATTENDED'] } }),
    Review.countDocuments({ user: userObjectId }),
    PomodoroSession.countDocuments({ user: userObjectId }),
  ]);

  const badges = [
    {
      key: 'first_session',
      title: 'First Focus Session',
      description: 'Complete your first study club seat session.',
      unlocked: completedCount >= 1,
      progress: `${Math.min(completedCount, 1)}/1`,
    },
    {
      key: 'streak_7',
      title: '7-Day Streak',
      description: 'Study 7 consecutive days in a row.',
      unlocked: insights.longestStreak >= 7,
      progress: `${Math.min(insights.longestStreak, 7)}/7`,
    },
    {
      key: 'focus_25h',
      title: '25h Focus Club',
      description: 'Log 25+ hours of study time in the last 30 days.',
      unlocked: insights.hoursLast30d >= 25,
      progress: `${Math.min(Math.round(insights.hoursLast30d), 25)}/25h`,
    },
    {
      key: 'event_goer',
      title: 'Community Builder',
      description: 'RSVP to your first workshop or event.',
      unlocked: eventCount >= 1,
      progress: `${Math.min(eventCount, 1)}/1`,
    },
    {
      key: 'pomodoro_pro',
      title: 'Pomodoro Pro',
      description: 'Complete 5 timed Pomodoro focus sprints.',
      unlocked: pomodoroCount >= 5,
      progress: `${Math.min(pomodoroCount, 5)}/5`,
    },
    {
      key: 'reviewer',
      title: 'Helpful Member',
      description: 'Share space feedback or a review.',
      unlocked: reviewCount >= 1,
      progress: `${Math.min(reviewCount, 1)}/1`,
    },
  ];

  return {
    unlockedCount: badges.filter((b) => b.unlocked).length,
    totalCount: badges.length,
    badges,
  };
};

export const getStudentAccountActivity = async (userId: string) => {
  const userObjectId = new Types.ObjectId(userId);
  const [user, logs] = await Promise.all([
    User.findById(userObjectId).select('lastLoginAt createdAt updatedAt isActive'),
    AuditLog.find({ actor: userObjectId })
      .sort({ createdAt: -1 })
      .limit(15)
      .select('action resource ipAddress userAgent createdAt'),
  ]);

  if (!user) throw new AppError('User not found.', 404);

  return {
    lastLoginAt: user.lastLoginAt || null,
    accountCreatedAt: user.createdAt,
    isActive: user.isActive,
    recentEvents: logs.map((l) => ({
      id: l._id.toString(),
      action: l.action,
      resource: l.resource,
      ipAddress: l.ipAddress || null,
      userAgent: l.userAgent || null,
      createdAt: l.createdAt,
    })),
  };
};

export const getStudentNotes = async (userId: string) => {
  const notes = await StudyNote.find({ user: new Types.ObjectId(userId) })
    .sort({ isDone: 1, createdAt: -1 })
    .limit(50);

  return notes.map((n) => ({
    id: n._id.toString(),
    text: n.text,
    isDone: n.isDone,
    createdAt: n.createdAt,
  }));
};

export const createStudentNote = async (userId: string, text: string) => {
  const note = await StudyNote.create({
    user: new Types.ObjectId(userId),
    text: text.trim(),
    isDone: false,
  });
  return {
    id: note._id.toString(),
    text: note.text,
    isDone: note.isDone,
    createdAt: note.createdAt,
  };
};

export const toggleStudentNote = async (userId: string, id: string) => {
  const note = await StudyNote.findOne({ _id: id, user: new Types.ObjectId(userId) });
  if (!note) throw new AppError('Note not found.', 404);
  note.isDone = !note.isDone;
  await note.save();
  return { id: note._id.toString(), isDone: note.isDone };
};

export const deleteStudentNote = async (userId: string, id: string) => {
  const deleted = await StudyNote.findOneAndDelete({
    _id: id,
    user: new Types.ObjectId(userId),
  });
  if (!deleted) throw new AppError('Note not found.', 404);
  return { id: deleted._id.toString(), deleted: true };
};

export const extendStudentBooking = async (
  userId: string,
  bookingId: string,
  extraHours: number
) => {
  const userObjectId = new Types.ObjectId(userId);
  const booking = await Booking.findOne({ _id: bookingId, user: userObjectId });
  if (!booking) throw new AppError('Booking not found.', 404);
  if (
    booking.status !== BOOKING_STATUS.CONFIRMED &&
    booking.status !== BOOKING_STATUS.CHECKED_IN
  ) {
    throw new AppError('Only active bookings can be extended.', 400);
  }
  await assertActiveMembership(userObjectId);

  const newEndTime = new Date(booking.endTime.getTime() + extraHours * 3600000);
  const totalHours = (newEndTime.getTime() - booking.startTime.getTime()) / 3600000;
  if (totalHours > 12) {
    throw new AppError('A single booking cannot exceed 12 hours.', 400);
  }

  const [seatOverlap, userOverlap] = await Promise.all([
    booking.seat
      ? Booking.findOne({
          _id: { $ne: booking._id },
          seat: booking.seat,
          status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
          startTime: { $lt: newEndTime },
          endTime: { $gt: booking.endTime },
        })
      : Promise.resolve(null),
    Booking.findOne({
      _id: { $ne: booking._id },
      user: userObjectId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
      startTime: { $lt: newEndTime },
      endTime: { $gt: booking.endTime },
    }),
  ]);

  if (seatOverlap) throw new AppError('Seat is booked right after your slot.', 409);
  if (userOverlap) throw new AppError('Extension overlaps with another booking.', 409);

  booking.endTime = newEndTime;
  await booking.save();

  return {
    id: booking._id.toString(),
    reference: makeBookingRef(booking._id.toString()),
    endTime: booking.endTime,
  };
};
