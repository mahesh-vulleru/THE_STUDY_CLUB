import mongoose from 'mongoose';
import dns from 'dns';
import { env } from './env';
import { logger } from '../utils/logger';

if (env.MONGODB_URI.startsWith('mongodb+srv://')) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (err) {
    logger.warn('Could not override DNS servers:', err);
  }
}

export const connectDB = async (uri = env.MONGODB_URI): Promise<typeof mongoose | null> => {
  try {
    const conn = await mongoose.connect(uri, {
      dbName: 'the_study_club',
      serverSelectionTimeoutMS: 5000,
    });
    logger.success(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    logger.warn(`MongoDB connection failed: ${message}`);
    logger.warn('Server will continue running in graceful mode until MongoDB is reachable.');
    return null;
  }
};

mongoose.connection.on('disconnected', () => {
  if (env.NODE_ENV !== 'test') {
    logger.warn('MongoDB disconnected.');
  }
});

mongoose.connection.on('error', (err) => {
  logger.error(`MongoDB error: ${err.message}`);
});
