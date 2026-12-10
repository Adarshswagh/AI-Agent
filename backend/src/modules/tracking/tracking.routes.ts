import { Router, Request, Response, NextFunction } from 'express';
import { trackingController } from './tracking.controller';
import { trackingRateLimiter } from '../../middleware/rateLimiter';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';

export const trackingRouter = Router();

// Permissive CORS middleware specifically for telemetry ingestion from client websites & dashboard
trackingRouter.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin || '*';
  res.header('Access-Control-Allow-Origin', origin);
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, x-organization-id, x-tenant-id'
  );

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

trackingRouter.post('/collect', trackingRateLimiter, (req, res, next) => trackingController.collect(req, res, next));
trackingRouter.post('/batch', trackingRateLimiter, (req, res, next) => trackingController.batch(req, res, next));
trackingRouter.post('/session/start', trackingRateLimiter, (req, res, next) => trackingController.startSession(req, res, next));
trackingRouter.post('/session/end', trackingRateLimiter, (req, res, next) => trackingController.endSession(req, res, next));
trackingRouter.get('/personalization', trackingRateLimiter, (req, res, next) => trackingController.getPublicPersonalizations(req, res, next));
trackingRouter.get('/status', authenticate, requireTenant, (req, res, next) => trackingController.getStatus(req, res, next));

