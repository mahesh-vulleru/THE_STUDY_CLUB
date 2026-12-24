import mongoose from 'mongoose';
import app from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { logger } from './utils/logger';

const startServer = async () => {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    logger.success(`THE STUDY CLUB server running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
    logger.info(`Health endpoint: http://localhost:${env.PORT}/api/v1/health`);
    logger.info(`Swagger docs:    http://localhost:${env.PORT}/api/v1/docs`);
  });

  const shutdown = async (signal: string) => {
    logger.warn(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await mongoose.connection.close(false);
      logger.info('Server and MongoDB connections closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
