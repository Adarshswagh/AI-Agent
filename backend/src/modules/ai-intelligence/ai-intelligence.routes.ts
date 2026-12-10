import { Router } from 'express';
import { Role } from '@prisma/client';
import { aiIntelligenceController } from './ai-intelligence.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant, requireRole } from '../../middleware/tenant.middleware';

export const aiIntelligenceRouter = Router();

// Strict authentication + tenant isolation on all AI Intelligence routes
aiIntelligenceRouter.use(authenticate, requireTenant);

// Module 1: AI Usage Monitoring & Provider Settings
aiIntelligenceRouter.get('/usage', (req, res, next) => aiIntelligenceController.getUsageOverview(req, res, next));
aiIntelligenceRouter.put(
  '/settings',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => aiIntelligenceController.updateSettings(req, res, next)
);

// Module 2: Business Understanding
aiIntelligenceRouter.get('/business-context/:websiteId', (req, res, next) =>
  aiIntelligenceController.getBusinessContext(req, res, next)
);
aiIntelligenceRouter.post('/business-context/:websiteId/analyze', (req, res, next) =>
  aiIntelligenceController.generateBusinessContext(req, res, next)
);

// Module 3: Behaviour Analysis
aiIntelligenceRouter.get('/behaviour/:websiteId', (req, res, next) =>
  aiIntelligenceController.getBehaviourAnalysis(req, res, next)
);
aiIntelligenceRouter.post('/behaviour/:websiteId/analyze', (req, res, next) =>
  aiIntelligenceController.runBehaviourAnalysis(req, res, next)
);

// Module 4: Recommendation Engine
aiIntelligenceRouter.get('/recommendations/:websiteId', (req, res, next) =>
  aiIntelligenceController.listRecommendations(req, res, next)
);
aiIntelligenceRouter.post('/recommendations/:websiteId/generate', (req, res, next) =>
  aiIntelligenceController.generateRecommendations(req, res, next)
);
aiIntelligenceRouter.patch('/recommendations/:id/status', (req, res, next) =>
  aiIntelligenceController.updateRecommendationStatus(req, res, next)
);

// Module 5: Dynamic Personalization (Review & Enable restricted to OWNER / ADMIN)
aiIntelligenceRouter.get('/personalization/:websiteId', (req, res, next) =>
  aiIntelligenceController.listPersonalizationRules(req, res, next)
);
aiIntelligenceRouter.post('/personalization/:websiteId/suggest', (req, res, next) =>
  aiIntelligenceController.suggestPersonalizationRules(req, res, next)
);
aiIntelligenceRouter.post('/personalization/:websiteId/rules', (req, res, next) =>
  aiIntelligenceController.createPersonalizationRule(req, res, next)
);
aiIntelligenceRouter.post(
  '/personalization/rules/:id/review',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => aiIntelligenceController.reviewPersonalizationRule(req, res, next)
);
aiIntelligenceRouter.patch(
  '/personalization/rules/:id/toggle',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => aiIntelligenceController.togglePersonalizationRule(req, res, next)
);
aiIntelligenceRouter.delete(
  '/personalization/rules/:id',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => aiIntelligenceController.deletePersonalizationRule(req, res, next)
);

// Module 6: AI Business Insights
aiIntelligenceRouter.get('/insights/:websiteId', (req, res, next) =>
  aiIntelligenceController.listBusinessInsights(req, res, next)
);
aiIntelligenceRouter.post('/insights/:websiteId/generate', (req, res, next) =>
  aiIntelligenceController.generateBusinessInsight(req, res, next)
);
