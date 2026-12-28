import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import { getTodayOperationsOverview } from './operationsService';

export const getTodayOverview = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const overview = await getTodayOperationsOverview();
    return sendSuccess(
      res,
      200,
      "Today's operations overview fetched successfully.",
      overview
    );
  } catch (err) {
    next(err);
  }
};
