import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { analyticsService, AnalyticsFilter } from './analytics.service';

const conversionGoalSchema = z.object({
  websiteId: z.string().min(1, 'websiteId is required'),
  eventName: z.string().min(1, 'eventName is required').max(100),
  eventCategory: z.string().max(50).optional(),
  description: z.string().max(300).optional(),
  isConversion: z.boolean().optional(),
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
}

export const analyticsController = new AnalyticsController();
