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
}

export class AnalyticsService {
  private getDateFilter(range?: string, start?: string, end?: string): { from: Date; to: Date } {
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

  private async getTargetWebsiteIds(filter: AnalyticsFilter): Promise<string[]> {
    if (!filter.organizationId) {
      return [];
    }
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

  private buildSessionWhere(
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

  private extractPathname(rawUrl: string | null | undefined): string {
    if (!rawUrl) return '/';
    try {
      const u = new URL(rawUrl);
      return u.pathname || '/';
    } catch {
      return rawUrl.split('?')[0] || '/';
    }
  }

  /**
   * 1. Overview Metrics (from real filtered PostgreSQL sessions, pageviews & visitors)
   */
  async getOverview(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);

    if (websiteIds.length === 0) {
      return {
        totalVisitors: 0,
        uniqueVisitors: 0,
        newVisitors: 0,
        returningVisitors: 0,
        totalSessions: 0,
        totalPageViews: 0,
        bounceRate: 0,
        bounceDefinition: 'Percentage of sessions with 1 or fewer page views',
        avgSessionDuration: 0,
        pagesPerSession: 0,
        from,
        to,
      };
    }

    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const matchingSessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        visitorId: true,
        isBounce: true,
        durationSeconds: true,
        pageViewCount: true,
        visitor: { select: { firstSeenAt: true } },
      },
    });

    const totalSessions = matchingSessions.length;
    const uniqueVisitorSet = new Set<string>();
    const newVisitorSet = new Set<string>();
    let bounceSessionsCount = 0;
    let totalDuration = 0;
    let totalPageViews = 0;

    for (const s of matchingSessions) {
      uniqueVisitorSet.add(s.visitorId);
      if (s.visitor.firstSeenAt >= from && s.visitor.firstSeenAt <= to) {
        newVisitorSet.add(s.visitorId);
      }
      if (s.isBounce) bounceSessionsCount += 1;
      totalDuration += s.durationSeconds || 0;
      totalPageViews += s.pageViewCount || 0;
    }

    // If no session filters are narrowed, also verify totalPageViews directly from PageView table
    if (!filter.deviceType && !filter.source && (!filter.visitorType || filter.visitorType === 'all')) {
      totalPageViews = await prisma.pageView.count({
        where: {
          websiteId: { in: websiteIds },
          timestamp: { gte: from, lte: to },
        },
      });
    }

    const uniqueVisitorsCount = uniqueVisitorSet.size;
    const newVisitorsCount = newVisitorSet.size;
    const returningVisitors = Math.max(0, uniqueVisitorsCount - newVisitorsCount);
    const bounceRate = totalSessions > 0 ? Math.round((bounceSessionsCount / totalSessions) * 100) : 0;
    const avgDurationSec = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0;
    const pagesPerSession = totalSessions > 0 ? Number((totalPageViews / totalSessions).toFixed(1)) : 0;

    return {
      totalVisitors: uniqueVisitorsCount,
      uniqueVisitors: uniqueVisitorsCount,
      newVisitors: newVisitorsCount,
      returningVisitors,
      totalSessions,
      totalPageViews,
      bounceRate,
      bounceDefinition: 'Percentage of sessions with 1 or fewer page views',
      avgSessionDuration: avgDurationSec,
      pagesPerSession,
      from,
      to,
    };
  }

  /**
   * 2. Timeseries / Trends (deduplicated unique visitors per day/hour)
   */
  async getTimeseries(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return [{ label: 'Now', visitors: 0, pageviews: 0 }];
    }
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        visitorId: true,
        startedAt: true,
        pageViewCount: true,
      },
      orderBy: { startedAt: 'asc' },
    });

    const isHourly = filter.range === 'today' || filter.range === 'yesterday';
    const pointsMap: Record<string, { label: string; visitorIds: Set<string>; pageviews: number }> = {};

    sessions.forEach((s) => {
      const date = new Date(s.startedAt);
      const key = isHourly
        ? `${date.getHours().toString().padStart(2, '0')}:00`
        : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      if (!pointsMap[key]) {
        pointsMap[key] = { label: key, visitorIds: new Set(), pageviews: 0 };
      }
      pointsMap[key].visitorIds.add(s.visitorId);
      pointsMap[key].pageviews += s.pageViewCount || 0;
    });

    const data = Object.values(pointsMap).map((p) => ({
      label: p.label,
      visitors: p.visitorIds.size,
      pageviews: p.pageviews,
    }));

    return data.length > 0 ? data : [{ label: 'Now', visitors: 0, pageviews: 0 }];
  }

  /**
   * 3. Top Sources (with real bounce rate & UTM campaigns)
   */
  async getSources(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        source: true,
        medium: true,
        campaign: true,
        isBounce: true,
      },
    });

    const sourceMap: Record<string, { sessions: number; bounces: number }> = {};
    sessions.forEach((s) => {
      const src = (s.source || 'direct').toLowerCase();
      if (!sourceMap[src]) sourceMap[src] = { sessions: 0, bounces: 0 };
      sourceMap[src].sessions += 1;
      if (s.isBounce) sourceMap[src].bounces += 1;
    });

    const total = sessions.length || 1;

    return Object.entries(sourceMap)
      .map(([name, stat]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        sessions: stat.sessions,
        bounceRate: Math.round((stat.bounces / stat.sessions) * 100),
        percentage: Math.round((stat.sessions / total) * 100),
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }

  /**
   * 4. Top Pages, Entry/Exit counts, real avgDuration & real landing bounceRate
   */
  async getPages(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const [pageViews, sessions] = await Promise.all([
      prisma.pageView.findMany({
        where: {
          websiteId: { in: websiteIds },
          timestamp: { gte: from, lte: to },
          session: sessionWhere,
        },
        select: {
          pageUrl: true,
          pageTitle: true,
          durationSeconds: true,
          visitorId: true,
          timestamp: true,
        },
        orderBy: { timestamp: 'desc' },
      }),
      prisma.session.findMany({
        where: sessionWhere,
        select: {
          landingPage: true,
          exitPage: true,
          isBounce: true,
        },
      }),
    ]);

    // Real per-page landing & exit stats from Session records
    const landingStats: Record<string, { entries: number; bounces: number }> = {};
    const exitStats: Record<string, number> = {};

    for (const s of sessions) {
      const entryPath = this.extractPathname(s.landingPage);
      if (!landingStats[entryPath]) landingStats[entryPath] = { entries: 0, bounces: 0 };
      landingStats[entryPath].entries += 1;
      if (s.isBounce) landingStats[entryPath].bounces += 1;

      if (s.exitPage) {
        const exitPath = this.extractPathname(s.exitPage);
        exitStats[exitPath] = (exitStats[exitPath] || 0) + 1;
      }
    }

    const pageMap: Record<
      string,
      {
        path: string;
        title: string;
        views: number;
        visitors: Set<string>;
        totalDuration: number;
        timedViewsCount: number;
        lastVisited: Date;
      }
    > = {};

    pageViews.forEach((pv) => {
      const path = this.extractPathname(pv.pageUrl);

      if (!pageMap[path]) {
        pageMap[path] = {
          path,
          title: pv.pageTitle || path,
          views: 0,
          visitors: new Set(),
          totalDuration: 0,
          timedViewsCount: 0,
          lastVisited: pv.timestamp,
        };
      }
      pageMap[path].views += 1;
      pageMap[path].visitors.add(pv.visitorId);
      if (pv.durationSeconds > 0) {
        pageMap[path].totalDuration += pv.durationSeconds;
        pageMap[path].timedViewsCount += 1;
      }
      if (pv.timestamp > pageMap[path].lastVisited) {
        pageMap[path].lastVisited = pv.timestamp;
      }
    });

    return Object.values(pageMap)
      .map((item) => {
        const landing = landingStats[item.path];
        const realBounceRate =
          landing && landing.entries > 0
            ? Math.round((landing.bounces / landing.entries) * 100)
            : 0;
        const realAvgDuration =
          item.timedViewsCount > 0 ? Math.round(item.totalDuration / item.timedViewsCount) : 0;

        return {
          path: item.path,
          title: item.title,
          views: item.views,
          uniqueVisitors: item.visitors.size,
          avgDuration: realAvgDuration,
          bounceRate: realBounceRate,
          entries: landing?.entries || 0,
          exits: exitStats[item.path] || 0,
          lastVisited: item.lastVisited,
        };
      })
      .sort((a, b) => b.views - a.views);
  }

  /**
   * Per-User Visitor Profiles (with sessions, activity stream & filters)
   */
  async getVisitorProfiles(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);

    const visitorWhere: Prisma.VisitorWhereInput = {
      websiteId: { in: websiteIds },
      lastSeenAt: { gte: from, lte: to },
    };

    if (filter.deviceType && filter.deviceType !== 'all') {
      visitorWhere.deviceType = { equals: filter.deviceType, mode: 'insensitive' };
    }
    if (filter.source && filter.source !== 'all') {
      visitorWhere.firstUtmSource = { equals: filter.source, mode: 'insensitive' };
    }
    if (filter.visitorType === 'new') {
      visitorWhere.firstSeenAt = { gte: from, lte: to };
    } else if (filter.visitorType === 'returning') {
      visitorWhere.firstSeenAt = { lt: from };
    }

    const visitors = await prisma.visitor.findMany({
      where: visitorWhere,
      orderBy: { lastSeenAt: 'desc' },
      take: 100,
      include: {
        sessions: {
          orderBy: { startedAt: 'desc' },
          take: 10,
          select: {
            id: true,
            sessionId: true,
            startedAt: true,
            durationSeconds: true,
            pageViewCount: true,
            eventCount: true,
            source: true,
            landingPage: true,
            isBounce: true,
          },
        },
        events: {
          orderBy: { timestamp: 'desc' },
          take: 30,
          select: {
            id: true,
            eventName: true,
            eventCategory: true,
            pageUrl: true,
            pageTitle: true,
            timestamp: true,
            eventProperties: true,
          },
        },
      },
    });

    return visitors.map((v) => ({
      id: v.id,
      websiteId: v.websiteId,
      anonymousId: v.anonymousId,
      externalUserId: v.externalUserId || null,
      firstSeenAt: v.firstSeenAt,
      lastSeenAt: v.lastSeenAt,
      deviceType: v.deviceType || 'desktop',
      browser: v.browser || 'Unknown',
      operatingSystem: v.operatingSystem || 'Unknown',
      source: v.firstUtmSource || 'Direct',
      referrer: v.firstReferrer || 'Direct Traffic',
      totalSessions: v.sessions.length,
      totalPageViews: v.sessions.reduce((acc, s) => acc + s.pageViewCount, 0),
      totalEvents: v.events.length,
      recentSessions: v.sessions,
      recentActivity: v.events,
    }));
  }

  /**
   * 5. Devices Breakdown
   */
  async getDevices(filter: AnalyticsFilter) {
    const envStats = await this.getEnvironmentBreakdown(filter);
    return envStats.devices;
  }

  /**
   * 5b. Full Environment Breakdown (Devices, Browsers, Operating Systems)
   */
  async getEnvironmentBreakdown(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return {
        devices: [
          { name: 'Desktop', count: 0, percentage: 0 },
          { name: 'Mobile', count: 0, percentage: 0 },
          { name: 'Tablet', count: 0, percentage: 0 },
        ],
        browsers: [],
        operatingSystems: [],
      };
    }
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        visitorId: true,
        deviceType: true,
        browser: true,
        operatingSystem: true,
      },
    });

    const devMap: Record<string, number> = { desktop: 0, mobile: 0, tablet: 0 };
    const browserMap: Record<string, number> = {};
    const osMap: Record<string, number> = {};

    sessions.forEach((s) => {
      const dev = (s.deviceType || 'desktop').toLowerCase();
      if (dev.includes('mob')) devMap.mobile += 1;
      else if (dev.includes('tab')) devMap.tablet += 1;
      else devMap.desktop += 1;

      const br = s.browser || 'Unknown';
      browserMap[br] = (browserMap[br] || 0) + 1;

      const os = s.operatingSystem || 'Unknown';
      osMap[os] = (osMap[os] || 0) + 1;
    });

    const total = sessions.length || 1;
    const toSortedList = (map: Record<string, number>) =>
      Object.entries(map)
        .map(([name, count]) => ({
          name,
          count,
          percentage: Math.round((count / total) * 100),
        }))
        .sort((a, b) => b.count - a.count);

    return {
      devices: [
        { name: 'Desktop', count: devMap.desktop, percentage: Math.round((devMap.desktop / total) * 100) },
        { name: 'Mobile', count: devMap.mobile, percentage: Math.round((devMap.mobile / total) * 100) },
        { name: 'Tablet', count: devMap.tablet, percentage: Math.round((devMap.tablet / total) * 100) },
      ],
      browsers: toSortedList(browserMap),
      operatingSystems: toSortedList(osMap),
    };
  }

  /**
   * 6. Custom Events
   */
  async getEvents(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const events = await prisma.trackingEvent.findMany({
      where: {
        websiteId: { in: websiteIds },
        timestamp: { gte: from, lte: to },
        ...(filter.eventName ? { eventName: filter.eventName } : {}),
        session: sessionWhere,
      },
      select: { eventName: true, eventCategory: true },
    });

    const eventMap: Record<string, { count: number; category: string | null }> = {};
    events.forEach((e) => {
      if (!eventMap[e.eventName]) {
        eventMap[e.eventName] = { count: 0, category: e.eventCategory };
      }
      eventMap[e.eventName].count += 1;
    });

    const total = events.length || 1;

    return Object.entries(eventMap)
      .map(([eventName, info]) => ({
        eventName,
        category: info.category,
        count: info.count,
        percentage: Math.round((info.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * 7. Configurable Funnel & Conversion Analysis
   */
  async getFunnel(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return [
        { step: 'Page View', count: 0, percentage: 0, dropOff: 0 },
        { step: 'Product / Service View', count: 0, percentage: 0, dropOff: 0 },
        { step: 'Checkout / Action Initiated', count: 0, percentage: 0, dropOff: 0 },
        { step: 'Goal Conversion Completed', count: 0, percentage: 0, dropOff: 0 },
      ];
    }
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    const customConversionGoals = await prisma.eventDefinition.findMany({
      where: {
        websiteId: { in: websiteIds },
        isConversion: true,
        isActive: true,
      },
      select: { eventName: true },
    });

    const configuredConversionEvents = customConversionGoals.map((g) => g.eventName);
    const defaultConversionEvents = ['purchase', 'appointment_booked', 'signup_completed', 'form_submit'];
    const targetConversionEvents =
      configuredConversionEvents.length > 0 ? configuredConversionEvents : defaultConversionEvents;

    const baseWhere: Prisma.TrackingEventWhereInput = {
      websiteId: { in: websiteIds },
      timestamp: { gte: from, lte: to },
      session: sessionWhere,
    };

    const [pageViews, productViews, checkouts, conversions] = await Promise.all([
      prisma.trackingEvent.count({
        where: { ...baseWhere, eventName: { in: ['page_view', 'view_page'] } },
      }),
      prisma.trackingEvent.count({
        where: {
          ...baseWhere,
          eventName: { in: ['product_view', 'service_view', 'property_view', 'pricing_view'] },
        },
      }),
      prisma.trackingEvent.count({
        where: {
          ...baseWhere,
          eventName: { in: ['checkout_started', 'appointment_started', 'trial_started', 'form_interaction'] },
        },
      }),
      prisma.trackingEvent.count({
        where: { ...baseWhere, eventName: { in: targetConversionEvents } },
      }),
    ]);

    const base = Math.max(pageViews, 1);
    return [
      { step: 'Page View', count: pageViews, percentage: pageViews > 0 ? 100 : 0, dropOff: 0 },
      {
        step: 'Product / Service View',
        count: productViews,
        percentage: Math.round((productViews / base) * 100),
        dropOff: Math.max(0, pageViews - productViews),
      },
      {
        step: 'Checkout / Action Initiated',
        count: checkouts,
        percentage: Math.round((checkouts / base) * 100),
        dropOff: Math.max(0, productViews - checkouts),
      },
      {
        step:
          configuredConversionEvents.length > 0
            ? `Conversions (${configuredConversionEvents.slice(0, 2).join(', ')})`
            : 'Goal Conversion Completed',
        count: conversions,
        percentage: Math.round((conversions / base) * 100),
        dropOff: Math.max(0, checkouts - conversions),
      },
    ];
  }

  /**
   * 8. User Journey Reconstruction (respects date range & filters)
   */
  async getUserJourneys(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];
    const { from, to } = this.getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = this.buildSessionWhere(websiteIds, from, to, filter);

    if (filter.eventName) {
      sessionWhere.events = {
        some: { eventName: filter.eventName },
      };
    }

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      orderBy: { startedAt: 'desc' },
      take: 30,
      include: {
        visitor: {
          select: {
            id: true,
            anonymousId: true,
            externalUserId: true,
            deviceType: true,
            browser: true,
            operatingSystem: true,
          },
        },
        events: {
          orderBy: { timestamp: 'asc' },
          take: 50,
          select: {
            id: true,
            eventName: true,
            pageUrl: true,
            pageTitle: true,
            timestamp: true,
            eventProperties: true,
          },
        },
      },
    });

    return sessions.map((s) => ({
      sessionId: s.sessionId,
      visitorId: s.visitor.externalUserId || s.visitor.anonymousId,
      rawAnonymousId: s.visitor.anonymousId,
      startedAt: s.startedAt,
      durationSeconds: s.durationSeconds,
      landingPage: s.landingPage,
      exitPage: s.exitPage,
      source: s.source,
      device: `${s.visitor.deviceType} • ${s.visitor.browser} on ${s.visitor.operatingSystem}`,
      eventsCount: s.events.length,
      journeySteps: s.events.map((e) => ({
        eventName: e.eventName,
        pageUrl: e.pageUrl,
        pageTitle: e.pageTitle,
        timestamp: e.timestamp,
        properties: e.eventProperties,
      })),
    }));
  }

  /**
   * 9. Real-time Live Visitors & 30-min minute-by-minute bar histogram
   */
  async getLiveStats(filter: AnalyticsFilter) {
    const websiteIds = await this.getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return { activeVisitorsNow: 0, last30MinutesHistogram: [] };
    }
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);

    const recentEvents = await prisma.trackingEvent.findMany({
      where: {
        websiteId: { in: websiteIds },
        timestamp: { gte: thirtyMinsAgo },
      },
      select: {
        visitorId: true,
        timestamp: true,
      },
    });

    const uniqueLiveVisitors = new Set(recentEvents.map((e) => e.visitorId)).size;

    const nowMin = Math.floor(Date.now() / 60000);
    const buckets: Record<number, number> = {};
    for (let i = 0; i < 30; i++) {
      buckets[nowMin - i] = 0;
    }

    recentEvents.forEach((e) => {
      const eMin = Math.floor(new Date(e.timestamp).getTime() / 60000);
      if (buckets[eMin] !== undefined) {
        buckets[eMin] += 1;
      }
    });

    const bars = Object.keys(buckets)
      .map(Number)
      .sort((a, b) => a - b)
      .map((minKey, idx) => ({
        minute: `-${30 - idx}m`,
        count: buckets[minKey],
      }));

    return {
      activeVisitorsNow: uniqueLiveVisitors,
      last30MinutesHistogram: bars,
    };
  }

  /**
   * 10. Configurable Conversion Event Definitions (CRUD)
   */
  async listConversionGoals(organizationId: string, websiteId?: string) {
    const websiteIds = await this.getTargetWebsiteIds({ organizationId, websiteId });
    if (websiteIds.length === 0) return [];

    return prisma.eventDefinition.findMany({
      where: { websiteId: { in: websiteIds } },
      orderBy: [{ isConversion: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async saveConversionGoal(
    organizationId: string,
    data: {
      websiteId: string;
      eventName: string;
      eventCategory?: string;
      description?: string;
      isConversion?: boolean;
    }
  ) {
    const site = await prisma.website.findFirst({
      where: { id: data.websiteId, organizationId },
      select: { id: true },
    });
    if (!site) {
      throw Object.assign(new Error('Website not found in your organization.'), { statusCode: 404 });
    }

    return prisma.eventDefinition.upsert({
      where: {
        websiteId_eventName: {
          websiteId: site.id,
          eventName: data.eventName.trim(),
        },
      },
      create: {
        websiteId: site.id,
        eventName: data.eventName.trim(),
        eventCategory: data.eventCategory || 'CONVERSION',
        description: data.description || null,
        isConversion: data.isConversion !== undefined ? data.isConversion : true,
        isActive: true,
      },
      update: {
        eventCategory: data.eventCategory || 'CONVERSION',
        description: data.description || undefined,
        isConversion: data.isConversion !== undefined ? data.isConversion : true,
        isActive: true,
      },
    });
  }

  async deleteConversionGoal(organizationId: string, goalId: string) {
    const goal = await prisma.eventDefinition.findFirst({
      where: {
        id: goalId,
        website: { organizationId },
      },
      select: { id: true },
    });
    if (!goal) {
      throw Object.assign(new Error('Conversion goal not found.'), { statusCode: 404 });
    }
    await prisma.eventDefinition.delete({ where: { id: goal.id } });
    return { deleted: true, id: goal.id };
  }

  /**
   * 11. DPDP / GDPR Privacy Compliance: Right to Erasure of a Visitor's Telemetry
   */
  async deleteVisitorData(organizationId: string, visitorId: string) {
    const visitor = await prisma.visitor.findFirst({
      where: {
        id: visitorId,
        website: { organizationId },
      },
      select: { id: true },
    });
    if (!visitor) {
      throw Object.assign(new Error('Visitor record not found in your organization.'), { statusCode: 404 });
    }
    await prisma.visitor.delete({ where: { id: visitor.id } });
    return { deleted: true, visitorId: visitor.id };
  }
}

export const analyticsService = new AnalyticsService();
