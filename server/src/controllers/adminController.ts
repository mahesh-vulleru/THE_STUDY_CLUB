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
    const [activeStudents, activeSubscriptions] = await Promise.all([
      User.countDocuments({
        role: ROLES.STUDENT,
        isActive: true,
      }),
      Subscription.countDocuments({
        status: SUBSCRIPTION_STATUS.ACTIVE,
      }),
    ]);

    return sendSuccess(res, 200, 'Admin overview stats fetched successfully.', {
      activeStudents,
      activeSubscriptions,
    });
  } catch (err) {
    next(err);
  }
};
