export interface WebPilotConfig {
  siteId: string;
  endpoint?: string;
  autoPageView?: boolean;
  autoOutboundLinks?: boolean;
  autoScrollDepth?: boolean;
  autoClickTracking?: boolean;
  autoRageClicks?: boolean;
  autoWebVitals?: boolean;
  autoErrorTracking?: boolean;
  autoFormTracking?: boolean;
  sessionTimeoutMinutes?: number;
  batchIntervalMs?: number;
  maxBatchSize?: number;
  debug?: boolean;
  respectDoNotTrack?: boolean;
}

export interface VisitorInfo {
  anonymousId: string;
  isNew: boolean;
  firstSeenAt: number;
  lastSeenAt: number;
  externalUserId?: string;
  consentGranted: boolean;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  browser: string;
  os: string;
  firstReferrer: string;
  firstUtmSource?: string;
}

export interface SessionInfo {
  sessionId: string;
  isNew?: boolean;
  startedAt: number;
  lastActivityAt: number;
  pageViewCount: number;
  eventCount: number;
  landingPage: string;
  referrer: string;
  source: string;
  medium?: string;
  campaign?: string;
}

export interface TrackingEventPayload {
  eventId: string;
  siteId: string;
  visitorId: string;
  sessionId: string;
  eventName: string;
  eventCategory?: string;
  eventProperties?: Record<string, unknown>;
  pageUrl: string;
  pageTitle: string;
  referrer: string;
  timestamp: string;
  deviceType: string;
  browser: string;
  os: string;
  source?: string;
  medium?: string;
  campaign?: string;
  timezone?: string;
}

