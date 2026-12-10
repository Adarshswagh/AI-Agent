import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { logger } from './utils/logger';
import { prisma } from './config/database';
import { redisClient } from './config/redis';
import { scanWorker } from './queues/scan.queue';
import { trackingWorker } from './queues/tracking.queue';
import { notificationWorkers } from './queues/notification.queue';
import { automationWorker } from './queues/automation.queue';

const server = http.createServer(app);

const PORT = env.PORT;

server.listen(PORT, () => {
  logger.info(`WebPilot AI Backend API running on port ${PORT} [${env.NODE_ENV}]`);
  logger.info(`Health check endpoint available at http://localhost:${PORT}/health`);
});

// Graceful shutdown handler
async function handleShutdown(signal: string) {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  server.close(async () => {
    logger.info('HTTP server closed');

    try {
      if (scanWorker) await scanWorker.close();
      if (trackingWorker) await trackingWorker.close();
      if (automationWorker) await automationWorker.close();
      await Promise.all(notificationWorkers.map((w) => w.close()));
      logger.info('BullMQ workers closed');
    } catch (err) {
      logger.error({ err }, 'Error closing BullMQ workers');
    }

    try {
      await prisma.$disconnect();
      logger.info('Prisma disconnected');
    } catch (err) {
      logger.error({ err }, 'Error during Prisma disconnect');
    }

    try {
      if (redisClient.status === 'ready' || redisClient.status === 'connect') {
        await redisClient.quit();
        logger.info('Redis client disconnected');
      }
    } catch (err) {
      logger.error({ err }, 'Error during Redis disconnect');
    }

    process.exit(0);
  });

  // Force close if graceful shutdown takes too long
  setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

