import { Types } from 'mongoose';
import { BOOKING_STATUS, SUBSCRIPTION_STATUS } from '../../constants/statuses';
import { Booking } from '../../models/Booking';
import { Notification } from '../../models/Notification';
import { Payment } from '../../models/Payment';
import { Subscription } from '../../models/Subscription';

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
