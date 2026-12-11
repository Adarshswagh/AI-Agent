import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { analyticsService, AnalyticsFilter } from './analytics.service';
import { analyticsAdvancedService } from './analytics-advanced.service';

const conversionGoalSchema = z.object({
  websiteId: z.string().min(1, 'websiteId is required'),
  eventName: z.string().min(1, 'eventName is required').max(100),
  eventCategory: z.string().max(50).optional(),
  description: z.string().max(300).optional(),
  isConversion: z.boolean().optional(),
});

const customFunnelSchema = z.object({
  websiteId: z.string().min(1, 'websiteId is required'),
  name: z.string().min(1, 'Funnel name is required').max(120),
  description: z.string().max(300).optional(),
  isDefault: z.boolean().optional(),
  steps: z
    .array(
      z.object({
        order: z.number().int().min(1),
        label: z.string().min(1).max(120),
        matchType: z.enum(['EVENT', 'URL_PATH', 'EVENT_OR_URL']),
        eventName: z.string().max(200).optional(),
        urlPattern: z.string().max(200).optional(),
      })
    )
    .min(2)
    .max(8),
});

const alertRuleSchema = z.object({
  websiteId: z.string().min(1, 'websiteId is required'),
  name: z.string().min(1).max(120),
  metric: z.enum(['TRAFFIC_DROP', 'BOUNCE_SPIKE', 'CONVERSION_DROP', 'ERROR_SPIKE']),
  thresholdPct: z.number().min(1).max(500),
  isActive: z.boolean().optional(),
});

const askCopilotSchema = z.object({
  websiteId: z.string().optional(),
  question: z.string().min(3, 'Question must be at least 3 characters').max(500),
  range: z.enum(['today', 'yesterday', '7d', '30d', '90d', 'custom']).optional(),
});

export class AnalyticsController {
  private extractFilter(req: Request): AnalyticsFilter {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const organizationId = (req as any).tenant?.id || '';
    const websiteId = (req.query.websiteId as string) || undefined;
    const range = (req.query.range as AnalyticsFilter['range']) || '30d';
    const startDate = (req.query.startDate as string) || undefined;
    const endDate = (req.query.endDate as string) || undefined;
    const deviceType = (req.query.deviceType as string) || undefined;
    const source = (req.query.source as string) || undefined;
    const visitorType = (req.query.visitorType as AnalyticsFilter['visitorType']) || undefined;
    const eventName = (req.query.eventName as string) || undefined;
    const visitorId = (req.query.visitorId as string) || undefined;
    const funnelId = (req.query.funnelId as string) || undefined;

    return {
      organizationId,
      websiteId,
      range,
      startDate,
      endDate,
      deviceType,
      source,
      visitorType,
      eventName,
      visitorId,
      funnelId,
    };
  }

  async getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getOverview(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getTimeseries(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getTimeseries(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getSources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getSources(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getPages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getPages(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getDevices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getDevices(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getEnvironment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getEnvironmentBreakdown(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getEvents(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getFunnel(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getJourneys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getUserJourneys(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getLiveStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getLiveStats(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getVisitors(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsService.getVisitorProfiles(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listConversions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.listConversionGoals(filter.organizationId, filter.websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async saveConversion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const body = conversionGoalSchema.parse(req.body);
      const data = await analyticsService.saveConversionGoal(filter.organizationId, body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteConversion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.deleteConversionGoal(filter.organizationId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteVisitor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.deleteVisitorData(filter.organizationId, String(req.params.visitorId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getCampaigns(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getCampaigns(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getLandingExit(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getLandingAndExitPages(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getGeo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getGeoBreakdown(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getEngagement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getBehaviourEngagement(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getFlows(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getPathFlows(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getRetention(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getCohortRetention(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getHeatmap(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getActivityHeatmap(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getTechHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await analyticsAdvancedService.getTechHealth(this.extractFilter(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listFunnels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.listFunnels(filter.organizationId, filter.websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async saveFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const body = customFunnelSchema.parse(req.body);
      const data = await analyticsAdvancedService.saveFunnel(filter.organizationId, body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.deleteFunnel(filter.organizationId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listAlertRules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.listAlertRules(filter.organizationId, filter.websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async saveAlertRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const body = alertRuleSchema.parse(req.body);
      const data = await analyticsAdvancedService.saveAlertRule(filter.organizationId, body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteAlertRule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.deleteAlertRule(filter.organizationId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listAlertLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.listAlertLogs(filter.organizationId, filter.websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async markAlertRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsAdvancedService.markAlertRead(filter.organizationId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async evaluateAnomalies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const websiteId = String(req.body?.websiteId || filter.websiteId || '');
      if (!websiteId) {
        res.status(400).json({ success: false, error: { message: 'websiteId is required' } });
        return;
      }
      const data = await analyticsAdvancedService.evaluateAnomalies(filter.organizationId, websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async exportReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const section = (req.query.section as 'overview' | 'pages' | 'sources' | 'campaigns' | 'geo' | 'events' | 'errors') || 'overview';
      const format = (req.query.format as 'csv' | 'json') || 'csv';
      const result = await analyticsAdvancedService.exportReport(filter, section, format);

      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="webpilot-${section}-${filter.range || '30d'}.csv"`);
        res.status(200).send(result.csv);
        return;
      }
      res.status(200).json({ success: true, data: result.data });
    } catch (error) {
      next(error);
    }
  }

  async askCopilot(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const body = askCopilotSchema.parse(req.body);
      const data = await analyticsAdvancedService.askAnalyticsCopilot(
        {
          ...filter,
          websiteId: body.websiteId || filter.websiteId,
          range: body.range || filter.range,
        },
        body.question
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const analyticsController = new AnalyticsController();
