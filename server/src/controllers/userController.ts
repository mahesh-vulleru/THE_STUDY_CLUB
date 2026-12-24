import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { User } from '../models/User';
import { sanitizeUser } from '../services/authService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

export const getMe = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) {
      return next(new AppError('User not found.', 404));
    }
    return sendSuccess(res, 200, 'Profile fetched successfully.', {
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

export const updateMe = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const allowedUpdates = {
      ...(req.body.fullName !== undefined && { fullName: req.body.fullName }),
      ...(req.body.phone !== undefined && { phone: req.body.phone }),
      ...(req.body.institution !== undefined && { institution: req.body.institution }),
      ...(req.body.courseOrField !== undefined && { courseOrField: req.body.courseOrField }),
    };

    const user = await User.findByIdAndUpdate(req.user?.id, allowedUpdates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    return sendSuccess(res, 200, 'Profile updated successfully.', {
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};
