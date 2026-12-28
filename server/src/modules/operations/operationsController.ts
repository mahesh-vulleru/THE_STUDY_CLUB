import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { sendSuccess } from '../../utils/apiResponse';
import {
  ArrivalFilter,
  getAttendanceHistory,
  getOperationsOccupancy,
  getTodayOperationsOverview,
  getUpcomingOperationsBookings,
  performStudentCheckIn,
  performStudentCheckOut,
  searchOperationsMembers,
  verifyBookingEligibility,
  verifyMemberEligibility,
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
    const { date, status, upcoming, reference, workspaceId } = req.query as {
      date?: string;
      status?: string;
      upcoming?: 'true' | 'false';
      reference?: string;
      workspaceId?: string;
    };

    const result = await getUpcomingOperationsBookings({
      date,
      status,
      upcoming,
      reference,
      workspaceId,
    });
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

export const searchMembers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const q = req.query.q ? String(req.query.q) : undefined;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 10;

    const result = await searchOperationsMembers({ q, page, limit });
    return sendSuccess(
      res,
      200,
      'Student and membership search completed successfully.',
      result
    );
  } catch (err) {
    next(err);
  }
};

export const verifyMember = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const memberId = String(req.params.memberId);
    const verification = await verifyMemberEligibility(memberId);
    return sendSuccess(
      res,
      200,
      'Membership eligibility verified successfully.',
      verification
    );
  } catch (err) {
    next(err);
  }
};

export const verifyBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const bookingId = String(req.params.bookingId);
    const verification = await verifyBookingEligibility(bookingId);
    return sendSuccess(
      res,
      200,
      'Booking eligibility verified successfully.',
      verification
    );
  } catch (err) {
    next(err);
  }
};

export const getCheckIns = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const q = req.query.q ? String(req.query.q) : undefined;
    const from = req.query.from ? String(req.query.from) : undefined;
    const to = req.query.to ? String(req.query.to) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 10;

    const result = await getAttendanceHistory(
      { q, from, to, status, page, limit },
      { id: req.user!.id, role: req.user!.role }
    );

    return sendSuccess(res, 200, 'Attendance history fetched successfully.', result);
  } catch (err) {
    next(err);
  }
};

export const checkIn = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const bookingId = String(req.body.bookingId);
    const staffId = req.user!.id;
    const result = await performStudentCheckIn(bookingId, staffId);
    return sendSuccess(res, 201, 'Student checked in successfully.', result);
  } catch (err) {
    next(err);
  }
};

export const checkOut = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const checkInId = String(req.params.id);
    const staffId = req.user!.id;
    const result = await performStudentCheckOut(checkInId, staffId);
    return sendSuccess(res, 200, 'Student checked out successfully.', result);
  } catch (err) {
    next(err);
  }
};
