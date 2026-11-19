import { Router, Request, Response } from 'express';
import { checkDatabaseConnection } from '../config/database';
import { checkRedisConnection } from '../config/redis';

export const healthRouter = Router();

healthRouter.get('/', async (req: Request, res: Response) => {
  const dbConnected = await checkDatabaseConnection();
  const redisStatus = await checkRedisConnection();

  const healthData = {
    status: 'ok',
    service: 'webpilot-backend',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    dependencies: {
      database: dbConnected ? 'connected (PostgreSQL 18)' : 'disconnected',
      redis: redisStatus,
    },
  };

  res.status(200).json(healthData);
});
