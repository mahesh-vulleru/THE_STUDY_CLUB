import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';

export const getHealth = (_req: Request, res: Response) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  return sendSuccess(res, 200, 'THE STUDY CLUB API is running', {
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    database: {
      status: isDbConnected ? 'connected' : 'disconnected',
      name: mongoose.connection.name || 'the_study_club',
    },
  });
};
