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
analyticsRouter.get('/environment', (req, res, next) => analyticsController.getEnvironment(req, res, next));
analyticsRouter.get('/events', (req, res, next) => analyticsController.getEvents(req, res, next));
analyticsRouter.get('/funnel', (req, res, next) => analyticsController.getFunnel(req, res, next));
analyticsRouter.get('/journeys', (req, res, next) => analyticsController.getJourneys(req, res, next));
analyticsRouter.get('/live', (req, res, next) => analyticsController.getLiveStats(req, res, next));
analyticsRouter.get('/visitors', (req, res, next) => analyticsController.getVisitors(req, res, next));
analyticsRouter.delete('/visitors/:visitorId', (req, res, next) => analyticsController.deleteVisitor(req, res, next));
analyticsRouter.get('/conversions', (req, res, next) => analyticsController.listConversions(req, res, next));
analyticsRouter.post('/conversions', (req, res, next) => analyticsController.saveConversion(req, res, next));
analyticsRouter.delete('/conversions/:id', (req, res, next) => analyticsController.deleteConversion(req, res, next));

// Tier 1, 2, 3 Advanced Analytics Routes
analyticsRouter.get('/campaigns', (req, res, next) => analyticsController.getCampaigns(req, res, next));
analyticsRouter.get('/landing-exit', (req, res, next) => analyticsController.getLandingExit(req, res, next));
analyticsRouter.get('/geo', (req, res, next) => analyticsController.getGeo(req, res, next));
analyticsRouter.get('/engagement', (req, res, next) => analyticsController.getEngagement(req, res, next));
analyticsRouter.get('/flows', (req, res, next) => analyticsController.getFlows(req, res, next));
analyticsRouter.get('/retention', (req, res, next) => analyticsController.getRetention(req, res, next));
analyticsRouter.get('/heatmap', (req, res, next) => analyticsController.getHeatmap(req, res, next));
analyticsRouter.get('/tech-health', (req, res, next) => analyticsController.getTechHealth(req, res, next));
analyticsRouter.get('/export', (req, res, next) => analyticsController.exportReport(req, res, next));

// Custom Multi-Step Funnels
analyticsRouter.get('/funnels', (req, res, next) => analyticsController.listFunnels(req, res, next));
analyticsRouter.post('/funnels', (req, res, next) => analyticsController.saveFunnel(req, res, next));
analyticsRouter.delete('/funnels/:id', (req, res, next) => analyticsController.deleteFunnel(req, res, next));

// Anomaly Alert Rules & Logs
analyticsRouter.get('/alerts/rules', (req, res, next) => analyticsController.listAlertRules(req, res, next));
analyticsRouter.post('/alerts/rules', (req, res, next) => analyticsController.saveAlertRule(req, res, next));
analyticsRouter.delete('/alerts/rules/:id', (req, res, next) => analyticsController.deleteAlertRule(req, res, next));
analyticsRouter.get('/alerts/logs', (req, res, next) => analyticsController.listAlertLogs(req, res, next));
analyticsRouter.patch('/alerts/logs/:id/read', (req, res, next) => analyticsController.markAlertRead(req, res, next));
analyticsRouter.post('/alerts/evaluate', (req, res, next) => analyticsController.evaluateAnomalies(req, res, next));

// Ask Analytics AI Copilot
analyticsRouter.post('/ask', (req, res, next) => analyticsController.askCopilot(req, res, next));
