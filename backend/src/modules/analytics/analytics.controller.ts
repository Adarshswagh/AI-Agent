import { Request, Response, NextFunction } from 'express';
import { analyticsService, AnalyticsFilter } from './analytics.service';

export class AnalyticsController {
  private extractFilter(req: Request): AnalyticsFilter {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const organizationId = (req as any).tenant?.id || (req.headers['x-organization-id'] as string) || '';
    const websiteId = (req.query.websiteId as string) || undefined;
    const range = (req.query.range as AnalyticsFilter['range']) || '30d';
    const startDate = (req.query.startDate as string) || undefined;
    const endDate = (req.query.endDate as string) || undefined;

    return {
      organizationId,
      websiteId,
      range,
      startDate,
      endDate,
    };
  }

  async getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getOverview(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getTimeseries(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getTimeseries(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getSources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getSources(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getPages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getPages(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getDevices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getDevices(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getEvents(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getFunnel(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getJourneys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getUserJourneys(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getLiveStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getLiveStats(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getVisitors(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filter = this.extractFilter(req);
      const data = await analyticsService.getVisitorProfiles(filter);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const analyticsController = new AnalyticsController();
