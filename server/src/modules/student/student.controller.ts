import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import * as studentService from './student.service';

export const getOverview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const overview = await studentService.getStudentOverview(req.user.id);
    return sendSuccess(res, 200, 'Student overview fetched successfully.', overview);
  } catch (err) {
    next(err);
  }
};

export const getMembership = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getMembershipAndPlans(req.user.id);
    return sendSuccess(res, 200, 'Membership details fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const getSubscriptions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const subscriptions = await studentService.getStudentSubscriptions(req.user.id);
    return sendSuccess(res, 200, 'Subscription history fetched successfully.', { subscriptions });
  } catch (err) {
    next(err);
  }
};

export const createSubscription = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.createSubscriptionRequest(req.user.id, {
      membershipId: req.body.membershipId,
      billingCycle: req.body.billingCycle,
      method: req.body.method,
      autoRenew: req.body.autoRenew,
    });
    return sendSuccess(
      res,
      201,
      'Subscription initiated. Payment is pending confirmation.',
      result
    );
  } catch (err) {
    next(err);
  }
};
