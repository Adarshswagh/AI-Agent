import { z } from 'zod';

export const IngestionEventSchema = z.object({
  eventId: z.string().min(1, 'eventId is required'),
  siteId: z.string().min(1, 'siteId is required'),
  visitorId: z.string().min(1, 'visitorId is required'),
  sessionId: z.string().min(1, 'sessionId is required'),
  eventName: z.string().min(1, 'eventName is required').max(100),
  eventCategory: z.string().max(50).optional(),
  eventProperties: z.record(z.unknown()).optional(),
  pageUrl: z.string().url('pageUrl must be a valid URL').or(z.string().min(1)),
  pageTitle: z.string().max(300).optional(),
  referrer: z.string().max(500).optional(),
  timestamp: z.string(),
  deviceType: z.string().optional(),
  browser: z.string().optional(),
  os: z.string().optional(),
  source: z.string().optional(),
  medium: z.string().optional(),
  campaign: z.string().optional(),
  country: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  region: z.string().max(100).optional(),
  timezone: z.string().max(100).optional(),
});

export const BatchIngestionSchema = z.object({
  events: z.array(IngestionEventSchema).min(1).max(50),
});

export const SessionStartSchema = z.object({
  siteId: z.string().min(1),
  visitorId: z.string().min(1),
  sessionId: z.string().min(1),
  landingPage: z.string().min(1),
  referrer: z.string().optional(),
  source: z.string().optional(),
  medium: z.string().optional(),
  campaign: z.string().optional(),
  deviceType: z.string().optional(),
  browser: z.string().optional(),
  os: z.string().optional(),
  country: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  region: z.string().max(100).optional(),
  timezone: z.string().max(100).optional(),
  timestamp: z.string().optional(),
});

export const SessionEndSchema = z.object({
  siteId: z.string().min(1),
  sessionId: z.string().min(1),
  exitPage: z.string().optional(),
  durationSeconds: z.number().optional(),
  timestamp: z.string().optional(),
});

