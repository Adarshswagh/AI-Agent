import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

export interface AnalyticsFilter {
  websiteId?: string;
  organizationId: string;
  range?: 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';
  startDate?: string;
  endDate?: string;
  deviceType?: string;
  source?: string;
  visitorType?: 'new' | 'returning' | 'all';
  eventName?: string;
  visitorId?: string;
  funnelId?: string;
}

export function getDateFilter(range?: string, start?: string, end?: string): { from: Date; to: Date } {
  const to = end ? new Date(end) : new Date();
  if (end && end.length === 10) {
    to.setHours(23, 59, 59, 999);
  }
  let from = new Date();

  if (range === 'today') {
    from = new Date();
    from.setHours(0, 0, 0, 0);
  } else if (range === 'yesterday') {
    from = new Date();
    from.setDate(from.getDate() - 1);
    from.setHours(0, 0, 0, 0);
    to.setDate(to.getDate() - 1);
    to.setHours(23, 59, 59, 999);
  } else if (range === '7d') {
    from.setDate(from.getDate() - 7);
  } else if (range === '90d') {
    from.setDate(from.getDate() - 90);
  } else if (range === 'custom' && start) {
    from = new Date(start);
    if (start.length === 10) {
      from.setHours(0, 0, 0, 0);
    }
  } else {
    from.setDate(from.getDate() - 30);
  }

  return { from, to };
}

export function getPreviousDateFilter(from: Date, to: Date): { prevFrom: Date; prevTo: Date } {
  const spanMs = Math.max(60 * 60 * 1000, to.getTime() - from.getTime());
  const prevTo = new Date(from.getTime() - 1);
  const prevFrom = new Date(prevTo.getTime() - spanMs);
  return { prevFrom, prevTo };
}

export async function getTargetWebsiteIds(filter: AnalyticsFilter): Promise<string[]> {
  if (!filter.organizationId) return [];
  if (filter.websiteId) {
    const site = await prisma.website.findFirst({
      where: {
        id: filter.websiteId,
        organizationId: filter.organizationId,
      },
      select: { id: true },
    });
    return site ? [site.id] : [];
  }
  const sites = await prisma.website.findMany({
    where: { organizationId: filter.organizationId },
    select: { id: true },
  });
  return sites.map((s) => s.id);
}

export function buildSessionWhere(
  websiteIds: string[],
  from: Date,
  to: Date,
  filter: AnalyticsFilter
): Prisma.SessionWhereInput {
  const where: Prisma.SessionWhereInput = {
    websiteId: { in: websiteIds },
    startedAt: { gte: from, lte: to },
  };

  if (filter.deviceType && filter.deviceType !== 'all') {
    where.deviceType = { equals: filter.deviceType, mode: 'insensitive' };
  }
  if (filter.source && filter.source !== 'all') {
    where.source = { equals: filter.source, mode: 'insensitive' };
  }
  if (filter.visitorType === 'new') {
    where.visitor = { firstSeenAt: { gte: from, lte: to } };
  } else if (filter.visitorType === 'returning') {
    where.visitor = { firstSeenAt: { lt: from } };
  }
  if (filter.visitorId) {
    where.visitor = {
      ...(where.visitor as Prisma.VisitorWhereInput | undefined),
      anonymousId: filter.visitorId,
    };
  }

  return where;
}

export function extractPathname(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '/';
  try {
    const u = new URL(rawUrl);
    return u.pathname || '/';
  } catch {
    return rawUrl.split('?')[0] || '/';
  }
}

export function matchesUrlPattern(pathname: string, pattern: string): boolean {
  const cleanPath = (pathname || '/').toLowerCase();
  const cleanPat = (pattern || '/').trim().toLowerCase();
  if (!cleanPat) return false;
  if (cleanPat.endsWith('*')) {
    const prefix = cleanPat.slice(0, -1);
    return cleanPath.startsWith(prefix);
  }
  return cleanPath === cleanPat || cleanPath.startsWith(`${cleanPat}/`);
}

export function computePercentDelta(current: number, previous: number): number | null {
  if (previous === 0 && current === 0) return 0;
  if (previous === 0) return 100;
  return Math.round(((current - previous) / previous) * 100);
}

export function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headLine, ...bodyLines].join('\n');
}

export async function getConfiguredConversionEvents(websiteIds: string[]): Promise<string[]> {
  const customConversionGoals = await prisma.eventDefinition.findMany({
    where: {
      websiteId: { in: websiteIds },
      isConversion: true,
      isActive: true,
    },
    select: { eventName: true },
  });
  const configured = customConversionGoals.map((g) => g.eventName);
  const defaults = ['purchase', 'appointment_booked', 'signup_completed', 'form_submit'];
  return configured.length > 0 ? configured : defaults;
}
