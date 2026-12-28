import crypto from 'crypto';
import { Types } from 'mongoose';
import {
  BOOKING_STATUS,
  MEMBERSHIP_STATUS,
  PAYMENT_STATUS,
  SUBSCRIPTION_STATUS,
} from '../../constants/statuses';
import { Booking } from '../../models/Booking';
import { Membership } from '../../models/Membership';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { Subscription } from '../../models/Subscription';
import { AppError } from '../../utils/AppError';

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
  }
) => {
  const plan = await Membership.findOne({
    _id: input.membershipId,
    status: MEMBERSHIP_STATUS.ACTIVE,
  });

  if (!plan) {
    throw new AppError('Selected membership plan is unavailable.', 404);
  }

  // Strictly compute price and dates on the server; never trust client values.
  const isQuarterly = input.billingCycle === 'QUARTERLY';
  const amount = isQuarterly
    ? (plan.priceQuarterly ?? plan.priceMonthly * 3)
    : plan.priceMonthly;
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
      currency: payment.currency,
      method: payment.method,
      status: payment.status,
      transactionRef: payment.transactionRef,
    },
  };
};
