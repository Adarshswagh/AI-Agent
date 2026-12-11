export interface IngestionEventDto {
  eventId: string;
  siteId: string;
  visitorId: string;
  sessionId: string;
  eventName: string;
  eventCategory?: string;
  eventProperties?: Record<string, unknown>;
  pageUrl: string;
  pageTitle?: string;
  referrer?: string;
  timestamp: string;
  deviceType?: string;
  browser?: string;
  os?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  country?: string;
  city?: string;
  region?: string;
  timezone?: string;
}

export interface BatchIngestionDto {
  events: IngestionEventDto[];
}

export interface SessionStartDto {
  siteId: string;
  visitorId: string;
  sessionId: string;
  landingPage: string;
  referrer?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  deviceType?: string;
  browser?: string;
  os?: string;
  country?: string;
  city?: string;
  region?: string;
  timezone?: string;
  timestamp?: string;
}

export interface SessionEndDto {
  siteId: string;
  sessionId: string;
  exitPage?: string;
  durationSeconds?: number;
  timestamp?: string;
}

