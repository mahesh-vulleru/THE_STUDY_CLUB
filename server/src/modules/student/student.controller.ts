import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import * as studentService from './student.service';

export const getOverview = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user?.id) {
      return next(new AppError('Authentication required.', 401));
    }

    const overview = await studentService.getStudentOverview(req.user.id);
    return sendSuccess(res, 200, 'Student overview fetched successfully.', overview);
  } catch (err) {
    next(err);
  }
};
