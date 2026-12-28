import { NextFunction, Request, Response } from 'express';
import { getCafeOverviewData } from '../services/cafeOverviewService';
import { sendSuccess } from '../utils/apiResponse';

export const getCafeOverview = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { from, to } = req.query as { from?: string; to?: string };
    const overview = await getCafeOverviewData({ from, to });
    return sendSuccess(res, 200, 'Café overview retrieved successfully', overview);
  } catch (error) {
    next(error);
  }
};
