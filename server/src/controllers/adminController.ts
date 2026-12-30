import { NextFunction, Response } from 'express';
import { ROLES } from '../constants/roles';
import { BOOKING_STATUS, SEAT_STATUS, SUBSCRIPTION_STATUS } from '../constants/statuses';
import { AuthRequest } from '../middleware/authMiddleware';
import { Booking } from '../models/Booking';
import { Seat } from '../models/Seat';
import { Subscription } from '../models/Subscription';
import { User } from '../models/User';
import { sendSuccess } from '../utils/apiResponse';

export const getOverviewStats = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const [
      activeStudents,
      activeSubscriptions,
      todayStudentRegistrations,
      pendingMembershipApprovals,
      todayBookings,
      usableSeats,
      occupiedSeats,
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
      ]);

    const workspaceOccupancy = usableSeats > 0 ? Math.round((occupiedSeats / usableSeats) * 100) : 0;

    return sendSuccess(res, 200, 'Admin overview stats fetched successfully.', {
      activeStudents,
      activeSubscriptions,
      todayStudentRegistrations,
      pendingMembershipApprovals,
      todayBookings,
      workspaceOccupancy,
    });
  } catch (err) {
    next(err);
  }
};
