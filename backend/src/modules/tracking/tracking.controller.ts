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
  /**
   * Extract geo hints from standard reverse proxy / CDN headers (Cloudflare, Vercel, CloudFront, Nginx).
   */
  private extractGeoHeaders(req: Request): { country?: string; city?: string; region?: string } {
    const pick = (key: string): string | undefined => {
      const val = req.headers[key];
      return typeof val === 'string' && val.trim() && val.trim().toUpperCase() !== 'XX'
        ? decodeURIComponent(val.trim()).substring(0, 100)
        : undefined;
    };

    const country =
      pick('cf-ipcountry') ||
      pick('x-vercel-ip-country') ||
      pick('cloudfront-viewer-country') ||
      pick('x-country-code') ||
      pick('x-geo-country');
    const city = pick('x-vercel-ip-city') || pick('cf-ipcity') || pick('x-geo-city');
    const region =
      pick('x-vercel-ip-country-region') || pick('cf-region') || pick('x-geo-region');

    return { country, city, region };
  }

  async collect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = IngestionEventSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const geo = this.extractGeoHeaders(req);
      const enriched = {
        ...validated,
        country: validated.country || geo.country,
        city: validated.city || geo.city,
        region: validated.region || geo.region,
      };
      const result = await trackingService.processEvent(enriched, origin);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async batch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = BatchIngestionSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const geo = this.extractGeoHeaders(req);
      const enrichedEvents = validated.events.map((evt) => ({
        ...evt,
        country: evt.country || geo.country,
        city: evt.city || geo.city,
        region: evt.region || geo.region,
      }));
      const result = await trackingService.processBatch(enrichedEvents, origin);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async startSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = SessionStartSchema.parse(req.body);
      const origin = req.headers.origin as string | undefined;
      const geo = this.extractGeoHeaders(req);
      const result = await trackingService.startSession(
        {
          ...validated,
          country: validated.country || geo.country,
          city: validated.city || geo.city,
          region: validated.region || geo.region,
        },
        origin
      );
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

