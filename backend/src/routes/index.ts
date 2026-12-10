import { Router, Request, Response } from 'express';
import path from 'path';
import { healthRouter } from './health.routes';
import { docsRouter } from './docs.routes';
import { authRouter } from '../modules/auth/auth.routes';
import { organizationRouter } from '../modules/organizations/organization.routes';
import { websiteRouter } from '../modules/websites/website.routes';
import { scannerRouter } from '../modules/scanner/scanner.routes';
import { industryRouter } from '../modules/industries/industry.routes';
import { businessFieldRouter } from '../modules/business-fields/business-field.routes';
import { businessConfigurationRouter } from '../modules/business-configurations/configuration.routes';
import { adminRouter } from '../modules/admin/admin.routes';
import { trackingRouter } from '../modules/tracking/tracking.routes';
import { analyticsRouter } from '../modules/analytics/analytics.routes';
import { aiIntelligenceRouter } from '../modules/ai-intelligence/ai-intelligence.routes';
import {
  notificationRouter,
  teamRouter,
  leadRouter,
  webhookRouter,
} from '../modules/notifications/notification.routes';

export const rootRouter = Router();

// Serve the compiled Tracking SDK script for external client websites
rootRouter.get('/sdk.js', (req: Request, res: Response) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Content-Type', 'application/javascript');
  const sdkPath = path.resolve(__dirname, '../../public/sdk.js');
  res.sendFile(sdkPath);
});

// Health & OpenAPI docs
rootRouter.use('/health', healthRouter);
rootRouter.use('/api/health', healthRouter);
rootRouter.use('/api', docsRouter);

// Module API routes
rootRouter.use('/api/auth', authRouter);
rootRouter.use('/api/organizations', organizationRouter);
rootRouter.use('/api/websites', websiteRouter);
rootRouter.use('/api/scanner', scannerRouter);
rootRouter.use('/api/industries', industryRouter);
rootRouter.use('/api/business-fields', businessFieldRouter);
rootRouter.use('/api/business-configurations', businessConfigurationRouter);
rootRouter.use('/api/admin', adminRouter);

// Phase 2 Tracking & Analytics API routes
rootRouter.use('/api/v1/tracking', trackingRouter);
rootRouter.use('/api/analytics', analyticsRouter);

// Phase 3 AI Intelligence API routes
rootRouter.use('/api/ai-intelligence', aiIntelligenceRouter);

// Phase 4 Notification & Communication System routes
rootRouter.use('/api/notifications', notificationRouter);
rootRouter.use('/api/team', teamRouter);
rootRouter.use('/api/leads', leadRouter);
rootRouter.use('/api/webhooks', webhookRouter);
