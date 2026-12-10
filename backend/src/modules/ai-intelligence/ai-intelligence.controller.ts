import { Request, Response, NextFunction } from 'express';
import { InsightPeriodType } from '@prisma/client';
import { aiEngineService } from './ai-engine.service';
import { businessUnderstandingService } from './business-understanding.service';
import { behaviourAnalysisService } from './behaviour-analysis.service';
import { recommendationService } from './recommendation.service';
import { personalizationService } from './personalization.service';
import { businessInsightsService } from './business-insights.service';
import {
  updateAISettingsSchema,
  runBehaviourAnalysisSchema,
  generateRecommendationsSchema,
  updateRecommendationStatusSchema,
  createPersonalizationRuleSchema,
  reviewPersonalizationRuleSchema,
  togglePersonalizationRuleSchema,
  generateInsightsSchema,
} from './ai-intelligence.validation';

export class AIIntelligenceController {
  // Module 1: AI Engine Overview, Settings & Usage
  async getUsageOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await aiEngineService.getUsageOverview(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = updateAISettingsSchema.parse(req.body);
      const data = await aiEngineService.updateSettings(req.tenant!.id, body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // Module 2: Business Understanding
  async getBusinessContext(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await businessUnderstandingService.getContext(String(req.params.websiteId), req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async generateBusinessContext(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await businessUnderstandingService.generateContext(String(req.params.websiteId), req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // Module 3: Behaviour Analysis
  async getBehaviourAnalysis(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await behaviourAnalysisService.getLatestReport(String(req.params.websiteId), req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async runBehaviourAnalysis(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = runBehaviourAnalysisSchema.parse(req.body || {});
      const data = await behaviourAnalysisService.runAnalysis(
        String(req.params.websiteId),
        req.tenant!.id,
        body.range,
        body.startDate,
        body.endDate
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // Module 4: Recommendation Engine
  async listRecommendations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await recommendationService.listRecommendations(String(req.params.websiteId), req.tenant!.id, {
        priority: (req.query.priority as string) || undefined,
        status: (req.query.status as string) || undefined,
        category: (req.query.category as string) || undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async generateRecommendations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = generateRecommendationsSchema.parse(req.body || {});
      const data = await recommendationService.generateRecommendations(
        String(req.params.websiteId),
        req.tenant!.id,
        body.range
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateRecommendationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = updateRecommendationStatusSchema.parse(req.body);
      const data = await recommendationService.updateStatus(String(req.params.id), req.tenant!.id, body.status);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // Module 5: Dynamic Personalization
  async listPersonalizationRules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await personalizationService.listRules(String(req.params.websiteId), req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async suggestPersonalizationRules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = generateRecommendationsSchema.parse(req.body || {});
      const data = await personalizationService.suggestRules(
        String(req.params.websiteId),
        req.tenant!.id,
        body.range
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async createPersonalizationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = createPersonalizationRuleSchema.parse(req.body);
      const data = await personalizationService.createCustomRule(
        String(req.params.websiteId),
        req.tenant!.id,
        req.user!.id,
        body
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async reviewPersonalizationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = reviewPersonalizationRuleSchema.parse(req.body);
      const data = await personalizationService.reviewRule(
        String(req.params.id),
        req.tenant!.id,
        req.user!.id,
        body.decision,
        body.enableImmediately
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async togglePersonalizationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = togglePersonalizationRuleSchema.parse(req.body);
      const data = await personalizationService.toggleRule(
        String(req.params.id),
        req.tenant!.id,
        body.isEnabled
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deletePersonalizationRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await personalizationService.deleteRule(String(req.params.id), req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // Module 6: AI Business Insights
  async listBusinessInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const periodType = req.query.periodType as InsightPeriodType | undefined;
      const data = await businessInsightsService.listHistory(
        String(req.params.websiteId),
        req.tenant!.id,
        periodType
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async generateBusinessInsight(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = generateInsightsSchema.parse(req.body || {});
      const data = await businessInsightsService.generateReport(
        String(req.params.websiteId),
        req.tenant!.id,
        body.periodType
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const aiIntelligenceController = new AIIntelligenceController();
