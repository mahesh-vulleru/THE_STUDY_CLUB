import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Space } from '../models/Space';
import { Membership } from '../models/Membership';
import { Event } from '../models/Event';
import { sendSuccess } from '../utils/apiResponse';

export const getSpaces = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return sendSuccess(res, 200, 'Spaces fetched (database offline)', { spaces: [] });
    }
    const spaces = await Space.find({ isActive: true }).sort({ createdAt: -1 });
    return sendSuccess(res, 200, 'Spaces fetched successfully.', { spaces });
  } catch (err) {
    next(err);
  }
};

export const getMemberships = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return sendSuccess(res, 200, 'Memberships fetched (database offline)', { memberships: [] });
    }
    const memberships = await Membership.find({ status: 'ACTIVE' }).sort({ sortOrder: 1 });
    return sendSuccess(res, 200, 'Memberships fetched successfully.', { memberships });
  } catch (err) {
    next(err);
  }
};

export const getEvents = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return sendSuccess(res, 200, 'Events fetched (database offline)', { events: [] });
    }
    const events = await Event.find({ status: { $in: ['UPCOMING', 'ONGOING'] } }).sort({ date: 1 });
    return sendSuccess(res, 200, 'Events fetched successfully.', { events });
  } catch (err) {
    next(err);
  }
};
