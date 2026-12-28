import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import {
  ArrivalFilter,
  getOperationsOccupancy,
  getTodayOperationsOverview,
  getUpcomingOperationsBookings,
} from './operationsService';

export const getTodayOverview = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const arrivalStatus = req.query.arrivalStatus
      ? (String(req.query.arrivalStatus).trim().toUpperCase() as ArrivalFilter)
      : undefined;

    const overview = await getTodayOperationsOverview({ arrivalStatus });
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

export const getOccupancy = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const occupancy = await getOperationsOccupancy();
    return sendSuccess(
      res,
      200,
      'Occupancy summary fetched successfully.',
      occupancy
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
