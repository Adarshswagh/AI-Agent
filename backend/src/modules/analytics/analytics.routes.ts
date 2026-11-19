import { Router } from 'express';
import { analyticsController } from './analytics.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate, requireTenant);

analyticsRouter.get('/overview', (req, res, next) => analyticsController.getOverview(req, res, next));
analyticsRouter.get('/timeseries', (req, res, next) => analyticsController.getTimeseries(req, res, next));
analyticsRouter.get('/sources', (req, res, next) => analyticsController.getSources(req, res, next));
analyticsRouter.get('/pages', (req, res, next) => analyticsController.getPages(req, res, next));
analyticsRouter.get('/devices', (req, res, next) => analyticsController.getDevices(req, res, next));
analyticsRouter.get('/events', (req, res, next) => analyticsController.getEvents(req, res, next));
analyticsRouter.get('/funnel', (req, res, next) => analyticsController.getFunnel(req, res, next));
analyticsRouter.get('/journeys', (req, res, next) => analyticsController.getJourneys(req, res, next));
analyticsRouter.get('/live', (req, res, next) => analyticsController.getLiveStats(req, res, next));
analyticsRouter.get('/visitors', (req, res, next) => analyticsController.getVisitors(req, res, next));

