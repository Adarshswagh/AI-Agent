import { Request, Response, NextFunction } from 'express';
import { trackingService } from './tracking.service';
import {
  IngestionEventSchema,
  BatchIngestionSchema,
  SessionStartSchema,
  SessionEndSchema,
} from './tracking.validator';

export class TrackingController {
  async collect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = IngestionEventSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const result = await trackingService.processEvent(validated, origin);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async batch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = BatchIngestionSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const result = await trackingService.processBatch(validated.events, origin);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async startSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = SessionStartSchema.parse(req.body);
      const result = await trackingService.startSession(validated);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async endSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = SessionEndSchema.parse(req.body);
      const result = await trackingService.endSession(validated);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const siteId = String(req.query.siteId || req.params.siteId || '');
      if (!siteId) {
        res.status(400).json({ success: false, error: { message: 'siteId query parameter is required' } });
        return;
      }
      const result = await trackingService.getWebsiteTrackingStatus(siteId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const trackingController = new TrackingController();

