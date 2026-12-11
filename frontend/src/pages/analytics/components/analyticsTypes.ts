export function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '0s';
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${rem}s`;
}

export interface OverviewDeltas {
  uniqueVisitors?: number | null;
  totalSessions?: number | null;
  totalPageViews?: number | null;
  bounceRate?: number | null;
  avgSessionDuration?: number | null;
  totalConversions?: number | null;
  conversionRate?: number | null;
}

export interface OverviewData {
  uniqueVisitors: number;
  newVisitors: number;
  returningVisitors: number;
  totalSessions: number;
  totalPageViews: number;
  bounceRate: number;
  avgSessionDuration: number;
  pagesPerSession: number;
  totalConversions?: number;
  conversionRate?: number;
  deltas?: OverviewDeltas;
}

export interface HeatmapData {
  cells: Array<{ dayIndex: number; day: string; hour: number; sessions: number; pageviews: number }>;
  peakSlot: { day: string; hour: number; sessions: number } | null;
}

export interface CampaignRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  uniqueVisitors: number;
  bounceRate: number;
  avgDuration: number;
  conversions: number;
  conversionRate: number;
}

export interface GeoData {
  countries: Array<{ name: string; sessions: number; visitors: number; bounceRate: number; percentage: number }>;
  cities: Array<{ city: string; country: string; sessions: number; visitors: number; percentage: number }>;
  timezones: Array<{ timezone: string; sessions: number; percentage: number }>;
}

export interface LandingExitData {
  landingPages: Array<{ path: string; sessions: number; sharePct: number; bounceRate: number; avgDuration: number }>;
  exitPages: Array<{ path: string; exits: number; exitRate: number }>;
}

export interface BehaviourEngagementData {
  scrollDistribution: Array<{ milestone: number; sessions: number; percentage: number }>;
  scrollByPage: Array<{ path: string; avgScrollDepth: number; samples: number }>;
  topCtas: Array<{ label: string; elementTag: string; path: string; clicks: number; uniqueVisitors: number }>;
  rageClicks: Array<{ label: string; selector: string; path: string; occurrences: number; affectedSessions: number }>;
}

export interface CustomFunnelStep {
  order: number;
  label: string;
  matchType: 'EVENT' | 'URL_PATH' | 'EVENT_OR_URL';
  eventName?: string;
  urlPattern?: string;
}

export interface CustomFunnelRecord {
  id: string;
  name: string;
  description?: string | null;
  stepsJson: CustomFunnelStep[];
  isDefault: boolean;
}

export interface PathFlowEdge {
  fromPath: string;
  toPath: string;
  count: number;
  percentage: number;
}

export interface CohortRow {
  cohortWeek: string;
  users: number;
  day1Pct: number;
  day3Pct: number;
  day7Pct: number;
  day14Pct: number;
  day30Pct: number;
}

export interface TechHealthData {
  vitals: Array<{
    metric: string;
    avg: number;
    p75: number;
    samples: number;
    goodPct: number;
    needsImprovementPct: number;
    poorPct: number;
  }>;
  slowestPages: Array<{ path: string; avgLcpMs: number; samples: number }>;
  errors: Array<{
    message: string;
    errorType: string;
    path: string;
    occurrences: number;
    affectedSessions: number;
    lastSeen: string;
  }>;
  totalErrors: number;
}

export interface AlertRuleRecord {
  id: string;
  name: string;
  metric: string;
  thresholdPct: number;
  isActive: boolean;
  lastTriggeredAt?: string | null;
  lastSummary?: string | null;
}

export interface AlertLogRecord {
  id: string;
  metric: string;
  severity: string;
  title: string;
  message: string;
  currentValue: number;
  baselineValue: number;
  deltaPct: number;
  isRead: boolean;
  createdAt: string;
}
