import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import {
  getTodayOperationsOverview,
  getUpcomingOperationsBookings,
} from './operationsService';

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

export const getBookings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { date, status, upcoming } = req.query as {
      date?: string;
      status?: string;
      upcoming?: 'true' | 'false';
    };

    const result = await getUpcomingOperationsBookings({ date, status, upcoming });
    return sendSuccess(
      res,
      200,
      'Operational bookings fetched successfully.',
      result
    );
  } catch (err) {
    next(err);
  }
};
