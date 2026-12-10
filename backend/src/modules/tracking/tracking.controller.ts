import { Request, Response, NextFunction } from 'express';
import { trackingService } from './tracking.service';
import { personalizationService } from '../ai-intelligence/personalization.service';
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
      const origin = req.headers.origin as string | undefined;
      const result = await trackingService.startSession(validated, origin);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async endSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = SessionEndSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const result = await trackingService.endSession(validated, origin);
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
      const result = await trackingService.getWebsiteTrackingStatus(siteId, req.tenant?.id);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getPublicPersonalizations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const siteId = String(req.query.siteId || '');
      const consent = req.query.consent !== 'false';
      if (!siteId) {
        res.status(400).json({ success: false, error: { message: 'siteId is required' } });
        return;
      }
      const rules = await personalizationService.getPublicActiveRules(siteId, consent);
      res.status(200).json({ success: true, data: rules });
    } catch (error) {
      next(error);
    }
  }
}

export const trackingController = new TrackingController();

