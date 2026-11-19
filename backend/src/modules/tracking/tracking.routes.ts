import { Router, Request, Response, NextFunction } from 'express';
import { trackingController } from './tracking.controller';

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

trackingRouter.post('/collect', (req, res, next) => trackingController.collect(req, res, next));
trackingRouter.post('/batch', (req, res, next) => trackingController.batch(req, res, next));
trackingRouter.post('/session/start', (req, res, next) => trackingController.startSession(req, res, next));
trackingRouter.post('/session/end', (req, res, next) => trackingController.endSession(req, res, next));
trackingRouter.get('/status', (req, res, next) => trackingController.getStatus(req, res, next));

