import { NextFunction, Response } from 'express';
import { ROLES } from '../constants/roles';
import { BOOKING_STATUS, PAYMENT_STATUS, SEAT_STATUS, SUBSCRIPTION_STATUS } from '../constants/statuses';
import { AuthRequest } from '../middleware/authMiddleware';
import { Booking } from '../models/Booking';
import { Payment } from '../models/Payment';
import { Seat } from '../models/Seat';
import { Subscription } from '../models/Subscription';
import { User } from '../models/User';
import { sendSuccess } from '../utils/apiResponse';

export const getOverviewStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const rangeParam = typeof req.query.range === 'string' ? req.query.range : 'Last 7 Days';
    const rangeStart = new Date(todayStart);
    if (rangeParam === 'Last 30 Days') {
      rangeStart.setDate(rangeStart.getDate() - 29);
    } else if (rangeParam !== 'Today') {
      rangeStart.setDate(rangeStart.getDate() - 6);
    }

    const [
      activeStudents,
      activeSubscriptions,
      todayStudentRegistrations,
      pendingMembershipApprovals,
      todayBookings,
      usableSeats,
      occupiedSeats,
      collectionsAgg,
    ] =
      await Promise.all([
        User.countDocuments({
          role: ROLES.STUDENT,
          isActive: true,
        }),
        Subscription.countDocuments({
          status: SUBSCRIPTION_STATUS.ACTIVE,
        }),
        User.countDocuments({
          role: ROLES.STUDENT,
          createdAt: { $gte: todayStart },
        }),
        Subscription.countDocuments({
          status: SUBSCRIPTION_STATUS.PENDING,
        }),
        Booking.countDocuments({
          startTime: { $gte: todayStart, $lt: tomorrowStart },
          status: { $ne: BOOKING_STATUS.CANCELLED },
        }),
        Seat.countDocuments({
          status: { $ne: SEAT_STATUS.MAINTENANCE },
        }),
        Seat.countDocuments({
          status: SEAT_STATUS.OCCUPIED,
        }),
        Payment.aggregate<{ total: number }>([
          {
            $match: {
              status: PAYMENT_STATUS.PAID,
              $or: [
                { paidAt: { $gte: rangeStart } },
                { paidAt: { $exists: false }, createdAt: { $gte: rangeStart } },
                { paidAt: null, createdAt: { $gte: rangeStart } },
              ],
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
      ]);

    const workspaceOccupancy = usableSeats > 0 ? Math.round((occupiedSeats / usableSeats) * 100) : 0;
    const collections = collectionsAgg[0]?.total ?? 0;

    return sendSuccess(res, 200, 'Admin overview stats fetched successfully.', {
      activeStudents,
      activeSubscriptions,
      todayStudentRegistrations,
      pendingMembershipApprovals,
      todayBookings,
      workspaceOccupancy,
      collections,
    });
  } catch (err) {
    next(err);
  }
};
