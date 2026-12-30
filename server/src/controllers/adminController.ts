import { NextFunction, Response } from 'express';
import { ROLES } from '../constants/roles';
import { SUBSCRIPTION_STATUS } from '../constants/statuses';
import { AuthRequest } from '../middleware/authMiddleware';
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

    const [activeStudents, activeSubscriptions, todayStudentRegistrations, pendingMembershipApprovals] =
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
      ]);

    return sendSuccess(res, 200, 'Admin overview stats fetched successfully.', {
      activeStudents,
      activeSubscriptions,
      todayStudentRegistrations,
      pendingMembershipApprovals,
    });
  } catch (err) {
    next(err);
  }
};
