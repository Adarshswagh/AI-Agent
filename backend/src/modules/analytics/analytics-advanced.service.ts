import { prisma } from '../../config/database';
import { aiEngineService } from '../ai-intelligence/ai-engine.service';
import { analyticsService } from './analytics.service';
import {
  AnalyticsFilter,
  getDateFilter,
  getTargetWebsiteIds,
  buildSessionWhere,
  extractPathname,
  getConfiguredConversionEvents,
  toCsv,
} from './analytics-helpers';

export interface CustomFunnelStepInput {
  order: number;
  label: string;
  matchType: 'EVENT' | 'URL_PATH' | 'EVENT_OR_URL';
  eventName?: string;
  urlPattern?: string;
}

export class AnalyticsAdvancedService {
  /**
   * Tier 1: UTM Campaigns & Medium Breakdown
   */
  async getCampaigns(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);
    const targetConversions = await getConfiguredConversionEvents(websiteIds);

    const [sessions, conversionEvents] = await Promise.all([
      prisma.session.findMany({
        where: sessionWhere,
        select: {
          id: true,
          visitorId: true,
          source: true,
          medium: true,
          campaign: true,
          isBounce: true,
          durationSeconds: true,
        },
      }),
      prisma.trackingEvent.findMany({
        where: {
          websiteId: { in: websiteIds },
          timestamp: { gte: from, lte: to },
          eventName: { in: targetConversions },
          session: sessionWhere,
        },
        select: { sessionId: true },
      }),
    ]);

    const convertedSessions = new Set(conversionEvents.map((e) => e.sessionId).filter(Boolean));
    const map: Record<
      string,
      {
        source: string;
        medium: string;
        campaign: string;
        sessions: number;
        visitors: Set<string>;
        bounces: number;
        conversions: number;
        durationSum: number;
      }
    > = {};

    for (const s of sessions) {
      const source = s.source || 'direct';
      const medium = s.medium || '(none)';
      const campaign = s.campaign || '(not set)';
      const key = `${source}||${medium}||${campaign}`;
      if (!map[key]) {
        map[key] = {
          source,
          medium,
          campaign,
          sessions: 0,
          visitors: new Set(),
          bounces: 0,
          conversions: 0,
          durationSum: 0,
        };
      }
      map[key].sessions += 1;
      map[key].visitors.add(s.visitorId);
      if (s.isBounce) map[key].bounces += 1;
      if (convertedSessions.has(s.id)) map[key].conversions += 1;
      map[key].durationSum += s.durationSeconds || 0;
    }

    return Object.values(map)
      .map((item) => ({
        source: item.source,
        medium: item.medium,
        campaign: item.campaign,
        sessions: item.sessions,
        uniqueVisitors: item.visitors.size,
        bounceRate: Math.round((item.bounces / item.sessions) * 100),
        avgDuration: Math.round(item.durationSum / item.sessions),
        conversions: item.conversions,
        conversionRate: Number(((item.conversions / item.sessions) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }

  /**
   * Tier 1: Landing Pages vs Exit Pages (Entry & Exit Rate)
   */
  async getLandingAndExitPages(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return { landingPages: [], exitPages: [] };

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        landingPage: true,
        exitPage: true,
        isBounce: true,
        durationSeconds: true,
      },
    });

    const landingMap: Record<string, { sessions: number; bounces: number; durationSum: number }> = {};
    const exitMap: Record<string, { exits: number }> = {};
    const totalSessions = Math.max(sessions.length, 1);

    for (const s of sessions) {
      const lp = extractPathname(s.landingPage);
      const ep = extractPathname(s.exitPage || s.landingPage);
      if (!landingMap[lp]) landingMap[lp] = { sessions: 0, bounces: 0, durationSum: 0 };
      landingMap[lp].sessions += 1;
      if (s.isBounce) landingMap[lp].bounces += 1;
      landingMap[lp].durationSum += s.durationSeconds || 0;

      if (!exitMap[ep]) exitMap[ep] = { exits: 0 };
      exitMap[ep].exits += 1;
    }

    const landingPages = Object.entries(landingMap)
      .map(([path, stat]) => ({
        path,
        sessions: stat.sessions,
        sharePct: Math.round((stat.sessions / totalSessions) * 100),
        bounceRate: Math.round((stat.bounces / stat.sessions) * 100),
        avgDuration: Math.round(stat.durationSum / stat.sessions),
      }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 20);

    const exitPages = Object.entries(exitMap)
      .map(([path, stat]) => ({
        path,
        exits: stat.exits,
        exitRate: Math.round((stat.exits / totalSessions) * 100),
      }))
      .sort((a, b) => b.exits - a.exits)
      .slice(0, 20);

    return { landingPages, exitPages };
  }

  /**
   * Tier 2: Geographic Analytics (Country, City, Timezone)
   */
  async getGeoBreakdown(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return { countries: [], cities: [], timezones: [] };

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: {
        visitorId: true,
        isBounce: true,
        country: true,
        city: true,
        visitor: { select: { country: true, city: true, timezone: true } },
      },
    });

    const total = Math.max(sessions.length, 1);
    const countryMap: Record<string, { sessions: number; bounces: number; visitors: Set<string> }> = {};
    const cityMap: Record<string, { country: string; sessions: number; visitors: Set<string> }> = {};
    const tzMap: Record<string, number> = {};

    for (const s of sessions) {
      const country = s.country || s.visitor.country || 'Unknown';
      const city = s.city || s.visitor.city || 'Unknown';
      const tz = s.visitor.timezone || 'Unknown';

      if (!countryMap[country]) countryMap[country] = { sessions: 0, bounces: 0, visitors: new Set() };
      countryMap[country].sessions += 1;
      if (s.isBounce) countryMap[country].bounces += 1;
      countryMap[country].visitors.add(s.visitorId);

      const cityKey = `${city}||${country}`;
      if (!cityMap[cityKey]) cityMap[cityKey] = { country, sessions: 0, visitors: new Set() };
      cityMap[cityKey].sessions += 1;
      cityMap[cityKey].visitors.add(s.visitorId);

      tzMap[tz] = (tzMap[tz] || 0) + 1;
    }

    return {
      countries: Object.entries(countryMap)
        .map(([name, st]) => ({
          name,
          sessions: st.sessions,
          visitors: st.visitors.size,
          bounceRate: Math.round((st.bounces / st.sessions) * 100),
          percentage: Math.round((st.sessions / total) * 100),
        }))
        .sort((a, b) => b.sessions - a.sessions),
      cities: Object.entries(cityMap)
        .map(([key, st]) => ({
          city: key.split('||')[0],
          country: st.country,
          sessions: st.sessions,
          visitors: st.visitors.size,
          percentage: Math.round((st.sessions / total) * 100),
        }))
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 20),
      timezones: Object.entries(tzMap)
        .map(([timezone, count]) => ({
          timezone,
          sessions: count,
          percentage: Math.round((count / total) * 100),
        }))
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 15),
    };
  }

  /**
   * Tier 2: Behaviour Engagement (Scroll Depth 25/50/75/100%, Top Clicked CTAs, Rage Clicks)
   */
  async getBehaviourEngagement(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return {
        scrollDistribution: [25, 50, 75, 100].map((d) => ({ milestone: d, sessions: 0, percentage: 0 })),
        scrollByPage: [],
        topCtas: [],
        rageClicks: [],
      };
    }

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const [totalSessions, events] = await Promise.all([
      prisma.session.count({ where: sessionWhere }),
      prisma.trackingEvent.findMany({
        where: {
          websiteId: { in: websiteIds },
          timestamp: { gte: from, lte: to },
          eventName: { in: ['scroll_depth', 'cta_click', 'rage_click'] },
          session: sessionWhere,
        },
        select: {
          eventName: true,
          eventProperties: true,
          pageUrl: true,
          sessionId: true,
          visitorId: true,
        },
      }),
    ]);

    const milestoneSessions: Record<number, Set<string>> = {
      25: new Set(),
      50: new Set(),
      75: new Set(),
      100: new Set(),
    };
    const pageScrollMap: Record<string, { maxSum: number; count: number }> = {};
    const ctaMap: Record<
      string,
      { label: string; elementTag: string; path: string; clicks: number; visitors: Set<string> }
    > = {};
    const rageMap: Record<
      string,
      { label: string; selector: string; path: string; occurrences: number; sessions: Set<string> }
    > = {};

    for (const ev of events) {
      const props = (ev.eventProperties || {}) as Record<string, unknown>;
      const path = String(props.path || extractPathname(ev.pageUrl));
      const sessKey = ev.sessionId || ev.visitorId;

      if (ev.eventName === 'scroll_depth') {
        const depth = Number(props.depth_percent || 0);
        for (const m of [25, 50, 75, 100]) {
          if (depth >= m) milestoneSessions[m].add(sessKey);
        }
        if (depth > 0) {
          if (!pageScrollMap[path]) pageScrollMap[path] = { maxSum: 0, count: 0 };
          pageScrollMap[path].maxSum += depth;
          pageScrollMap[path].count += 1;
        }
      } else if (ev.eventName === 'cta_click') {
        const label = String(props.label || 'Button').trim().substring(0, 80);
        const elementTag = String(props.element_tag || 'button');
        const key = `${label}||${elementTag}||${path}`;
        if (!ctaMap[key]) {
          ctaMap[key] = { label, elementTag, path, clicks: 0, visitors: new Set() };
        }
        ctaMap[key].clicks += 1;
        ctaMap[key].visitors.add(ev.visitorId);
      } else if (ev.eventName === 'rage_click') {
        const label = String(props.label || 'Element').trim().substring(0, 80);
        const selector = String(props.selector || '');
        const key = `${selector}||${path}`;
        if (!rageMap[key]) {
          rageMap[key] = { label, selector, path, occurrences: 0, sessions: new Set() };
        }
        rageMap[key].occurrences += 1;
        rageMap[key].sessions.add(sessKey);
      }
    }

    const denom = Math.max(totalSessions, 1);

    return {
      scrollDistribution: [25, 50, 75, 100].map((m) => ({
        milestone: m,
        sessions: milestoneSessions[m].size,
        percentage: totalSessions > 0 ? Math.min(100, Math.round((milestoneSessions[m].size / denom) * 100)) : 0,
      })),
      scrollByPage: Object.entries(pageScrollMap)
        .map(([path, st]) => ({
          path,
          avgScrollDepth: Math.round(st.maxSum / st.count),
          samples: st.count,
        }))
        .sort((a, b) => b.samples - a.samples)
        .slice(0, 15),
      topCtas: Object.values(ctaMap)
        .map((c) => ({
          label: c.label,
          elementTag: c.elementTag,
          path: c.path,
          clicks: c.clicks,
          uniqueVisitors: c.visitors.size,
        }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 20),
      rageClicks: Object.values(rageMap)
        .map((r) => ({
          label: r.label,
          selector: r.selector,
          path: r.path,
          occurrences: r.occurrences,
          affectedSessions: r.sessions.size,
        }))
        .sort((a, b) => b.occurrences - a.occurrences)
        .slice(0, 15),
    };
  }

  /**
   * Tier 2: Page-to-Page Path Flow Transitions
   */
  async getPathFlows(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const pageViews = await prisma.pageView.findMany({
      where: {
        websiteId: { in: websiteIds },
        timestamp: { gte: from, lte: to },
        session: sessionWhere,
      },
      select: {
        sessionId: true,
        pageUrl: true,
        timestamp: true,
      },
      orderBy: [{ sessionId: 'asc' }, { timestamp: 'asc' }],
    });

    const bySession = new Map<string, string[]>();
    for (const pv of pageViews) {
      if (!pv.sessionId) continue;
      const list = bySession.get(pv.sessionId) || [];
      const path = extractPathname(pv.pageUrl);
      if (list[list.length - 1] !== path) {
        list.push(path);
      }
      bySession.set(pv.sessionId, list);
    }

    const edgeCounts: Record<string, number> = {};
    let totalTransitions = 0;

    for (const [, paths] of bySession) {
      for (let i = 0; i < paths.length; i++) {
        const fromPath = paths[i];
        const toPath = i + 1 < paths.length ? paths[i + 1] : '(Exit)';
        const key = `${fromPath}||${toPath}`;
        edgeCounts[key] = (edgeCounts[key] || 0) + 1;
        totalTransitions += 1;
      }
    }

    const denom = Math.max(totalTransitions, 1);
    return Object.entries(edgeCounts)
      .map(([key, count]) => {
        const [fromPath, toPath] = key.split('||');
        return {
          fromPath,
          toPath,
          count,
          percentage: Math.round((count / denom) * 100),
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
  }

  /**
   * Tier 2: Cohort Retention Matrix (Weekly Cohorts over Day 1, Day 3, Day 7, Day 14, Day 30)
   */
  async getCohortRetention(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return [];

    const since = new Date();
    since.setDate(since.getDate() - 56); // Up to 8 weeks

    const visitors = await prisma.visitor.findMany({
      where: {
        websiteId: { in: websiteIds },
        firstSeenAt: { gte: since },
      },
      select: {
        id: true,
        firstSeenAt: true,
        sessions: {
          select: { startedAt: true },
        },
      },
    });

    const getWeekStart = (d: Date) => {
      const copy = new Date(d);
      copy.setHours(0, 0, 0, 0);
      copy.setDate(copy.getDate() - copy.getDay());
      return copy.toISOString().slice(0, 10);
    };

    const cohorts: Record<
      string,
      { users: number; d1: number; d3: number; d7: number; d14: number; d30: number }
    > = {};

    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    for (const v of visitors) {
      const cohortKey = getWeekStart(v.firstSeenAt);
      if (!cohorts[cohortKey]) {
        cohorts[cohortKey] = { users: 0, d1: 0, d3: 0, d7: 0, d14: 0, d30: 0 };
      }
      cohorts[cohortKey].users += 1;

      const firstMs = v.firstSeenAt.getTime();
      const sessionOffsets = v.sessions.map((s) => Math.floor((s.startedAt.getTime() - firstMs) / dayMs));

      if (nowMs - firstMs >= 1 * dayMs && sessionOffsets.some((o) => o >= 1)) cohorts[cohortKey].d1 += 1;
      if (nowMs - firstMs >= 3 * dayMs && sessionOffsets.some((o) => o >= 3)) cohorts[cohortKey].d3 += 1;
      if (nowMs - firstMs >= 7 * dayMs && sessionOffsets.some((o) => o >= 7)) cohorts[cohortKey].d7 += 1;
      if (nowMs - firstMs >= 14 * dayMs && sessionOffsets.some((o) => o >= 14)) cohorts[cohortKey].d14 += 1;
      if (nowMs - firstMs >= 30 * dayMs && sessionOffsets.some((o) => o >= 30)) cohorts[cohortKey].d30 += 1;
    }

    return Object.entries(cohorts)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 8)
      .map(([cohortWeek, st]) => ({
        cohortWeek,
        users: st.users,
        day1Pct: Math.round((st.d1 / st.users) * 100),
        day3Pct: Math.round((st.d3 / st.users) * 100),
        day7Pct: Math.round((st.d7 / st.users) * 100),
        day14Pct: Math.round((st.d14 / st.users) * 100),
        day30Pct: Math.round((st.d30 / st.users) * 100),
      }));
  }

  /**
   * Tier 2: 24x7 Activity Heatmap (Day of Week x Hour of Day)
   */
  async getActivityHeatmap(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) return { cells: [], peakSlot: null };

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const sessions = await prisma.session.findMany({
      where: sessionWhere,
      select: { startedAt: true, pageViewCount: true },
    });

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const grid: Array<Array<{ sessions: number; pageviews: number }>> = Array.from({ length: 7 }, () =>
      Array.from({ length: 24 }, () => ({ sessions: 0, pageviews: 0 }))
    );

    for (const s of sessions) {
      const dt = new Date(s.startedAt);
      const d = dt.getDay();
      const h = dt.getHours();
      grid[d][h].sessions += 1;
      grid[d][h].pageviews += s.pageViewCount || 0;
    }

    const cells: Array<{ dayIndex: number; day: string; hour: number; sessions: number; pageviews: number }> = [];
    let peakSlot: { day: string; hour: number; sessions: number } | null = null;

    for (let d = 0; d < 7; d++) {
      for (let h = 0; h < 24; h++) {
        const cell = grid[d][h];
        cells.push({
          dayIndex: d,
          day: days[d],
          hour: h,
          sessions: cell.sessions,
          pageviews: cell.pageviews,
        });
        if (!peakSlot || cell.sessions > peakSlot.sessions) {
          peakSlot = { day: days[d], hour: h, sessions: cell.sessions };
        }
      }
    }

    return { cells, peakSlot: peakSlot && peakSlot.sessions > 0 ? peakSlot : null };
  }

  /**
   * Tier 3: Core Web Vitals & JS Error Tracking
   */
  async getTechHealth(filter: AnalyticsFilter) {
    const websiteIds = await getTargetWebsiteIds(filter);
    if (websiteIds.length === 0) {
      return { vitals: [], slowestPages: [], errors: [], totalErrors: 0 };
    }

    const { from, to } = getDateFilter(filter.range, filter.startDate, filter.endDate);
    const sessionWhere = buildSessionWhere(websiteIds, from, to, filter);

    const events = await prisma.trackingEvent.findMany({
      where: {
        websiteId: { in: websiteIds },
        timestamp: { gte: from, lte: to },
        eventName: { in: ['web_vital', 'js_error'] },
        session: sessionWhere,
      },
      select: {
        eventName: true,
        eventProperties: true,
        pageUrl: true,
        sessionId: true,
        timestamp: true,
      },
      orderBy: { timestamp: 'desc' },
    });

    const vitalBuckets: Record<
      string,
      { values: number[]; good: number; needsImprovement: number; poor: number }
    > = {};
    const pageLcpMap: Record<string, { sum: number; count: number }> = {};
    const errorMap: Record<
      string,
      { message: string; errorType: string; path: string; occurrences: number; sessions: Set<string>; lastSeen: Date }
    > = {};
    let totalErrors = 0;

    for (const ev of events) {
      const props = (ev.eventProperties || {}) as Record<string, unknown>;
      const path = String(props.path || extractPathname(ev.pageUrl));

      if (ev.eventName === 'web_vital') {
        const metric = String(props.metric || '').toUpperCase();
        const value = Number(props.value);
        const rating = String(props.rating || 'good');
        if (!metric || isNaN(value)) continue;

        if (!vitalBuckets[metric]) {
          vitalBuckets[metric] = { values: [], good: 0, needsImprovement: 0, poor: 0 };
        }
        vitalBuckets[metric].values.push(value);
        if (rating === 'good') vitalBuckets[metric].good += 1;
        else if (rating === 'poor') vitalBuckets[metric].poor += 1;
        else vitalBuckets[metric].needsImprovement += 1;

        if (metric === 'LCP') {
          if (!pageLcpMap[path]) pageLcpMap[path] = { sum: 0, count: 0 };
          pageLcpMap[path].sum += value;
          pageLcpMap[path].count += 1;
        }
      } else if (ev.eventName === 'js_error') {
        totalErrors += 1;
        const message = String(props.message || 'Unknown error').substring(0, 200);
        const errorType = String(props.error_type || 'runtime_error');
        const key = `${message}||${path}`;
        if (!errorMap[key]) {
          errorMap[key] = {
            message,
            errorType,
            path,
            occurrences: 0,
            sessions: new Set(),
            lastSeen: ev.timestamp,
          };
        }
        errorMap[key].occurrences += 1;
        if (ev.sessionId) errorMap[key].sessions.add(ev.sessionId);
        if (ev.timestamp > errorMap[key].lastSeen) errorMap[key].lastSeen = ev.timestamp;
      }
    }

    const vitals = Object.entries(vitalBuckets).map(([metric, bucket]) => {
      const sorted = [...bucket.values].sort((a, b) => a - b);
      const avg = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
      const p75Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75));
      const p75 = sorted[p75Idx];
      const total = sorted.length;
      return {
        metric,
        avg: metric === 'CLS' ? Number(avg.toFixed(3)) : Math.round(avg),
        p75: metric === 'CLS' ? Number(p75.toFixed(3)) : Math.round(p75),
        samples: total,
        goodPct: Math.round((bucket.good / total) * 100),
        needsImprovementPct: Math.round((bucket.needsImprovement / total) * 100),
        poorPct: Math.round((bucket.poor / total) * 100),
      };
    });

    const slowestPages = Object.entries(pageLcpMap)
      .map(([path, st]) => ({
        path,
        avgLcpMs: Math.round(st.sum / st.count),
        samples: st.count,
      }))
      .sort((a, b) => b.avgLcpMs - a.avgLcpMs)
      .slice(0, 10);

    const errors = Object.values(errorMap)
      .map((e) => ({
        message: e.message,
        errorType: e.errorType,
        path: e.path,
        occurrences: e.occurrences,
        affectedSessions: e.sessions.size,
        lastSeen: e.lastSeen,
      }))
      .sort((a, b) => b.occurrences - a.occurrences)
      .slice(0, 20);

    return { vitals, slowestPages, errors, totalErrors };
  }

  /**
   * Custom Funnel Definitions CRUD
   */
  async listFunnels(organizationId: string, websiteId?: string) {
    const websiteIds = await getTargetWebsiteIds({ organizationId, websiteId });
    if (websiteIds.length === 0) return [];
    return prisma.analyticsFunnel.findMany({
      where: { organizationId, websiteId: { in: websiteIds } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async saveFunnel(
    organizationId: string,
    data: {
      websiteId: string;
      name: string;
      description?: string;
      steps: CustomFunnelStepInput[];
      isDefault?: boolean;
    }
  ) {
    const site = await prisma.website.findFirst({
      where: { id: data.websiteId, organizationId },
      select: { id: true },
    });
    if (!site) {
      throw Object.assign(new Error('Website not found in your organization.'), { statusCode: 404 });
    }

    if (data.isDefault) {
      await prisma.analyticsFunnel.updateMany({
        where: { websiteId: site.id, organizationId },
        data: { isDefault: false },
      });
    }

    return prisma.analyticsFunnel.create({
      data: {
        organizationId,
        websiteId: site.id,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        stepsJson: data.steps as any,
        isDefault: Boolean(data.isDefault),
      },
    });
  }

  async deleteFunnel(organizationId: string, funnelId: string) {
    const funnel = await prisma.analyticsFunnel.findFirst({
      where: { id: funnelId, organizationId },
      select: { id: true },
    });
    if (!funnel) {
      throw Object.assign(new Error('Custom funnel not found.'), { statusCode: 404 });
    }
    await prisma.analyticsFunnel.delete({ where: { id: funnel.id } });
    return { deleted: true, id: funnel.id };
  }

  /**
   * Tier 3: Anomaly Alert Rules, Logs & Evaluation
   */
  async listAlertRules(organizationId: string, websiteId?: string) {
    const websiteIds = await getTargetWebsiteIds({ organizationId, websiteId });
    if (websiteIds.length === 0) return [];
    return prisma.analyticsAlertRule.findMany({
      where: { organizationId, websiteId: { in: websiteIds } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async saveAlertRule(
    organizationId: string,
    data: { websiteId: string; name: string; metric: string; thresholdPct: number; isActive?: boolean }
  ) {
    const site = await prisma.website.findFirst({
      where: { id: data.websiteId, organizationId },
      select: { id: true },
    });
    if (!site) {
      throw Object.assign(new Error('Website not found in your organization.'), { statusCode: 404 });
    }

    return prisma.analyticsAlertRule.create({
      data: {
        organizationId,
        websiteId: site.id,
        name: data.name.trim(),
        metric: data.metric,
        thresholdPct: data.thresholdPct,
        isActive: data.isActive !== undefined ? data.isActive : true,
      },
    });
  }

  async deleteAlertRule(organizationId: string, ruleId: string) {
    const rule = await prisma.analyticsAlertRule.findFirst({
      where: { id: ruleId, organizationId },
      select: { id: true },
    });
    if (!rule) {
      throw Object.assign(new Error('Alert rule not found.'), { statusCode: 404 });
    }
    await prisma.analyticsAlertRule.delete({ where: { id: rule.id } });
    return { deleted: true, id: rule.id };
  }

  async listAlertLogs(organizationId: string, websiteId?: string) {
    const websiteIds = await getTargetWebsiteIds({ organizationId, websiteId });
    if (websiteIds.length === 0) return [];
    return prisma.analyticsAlertLog.findMany({
      where: { organizationId, websiteId: { in: websiteIds } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async markAlertRead(organizationId: string, alertId: string) {
    const alert = await prisma.analyticsAlertLog.findFirst({
      where: { id: alertId, organizationId },
      select: { id: true },
    });
    if (!alert) throw Object.assign(new Error('Alert not found.'), { statusCode: 404 });
    return prisma.analyticsAlertLog.update({
      where: { id: alert.id },
      data: { isRead: true },
    });
  }

  /**
   * Evaluate last 24h vs previous 7-day daily baseline for configured alert rules (or default checks).
   */
  async evaluateAnomalies(organizationId: string, websiteId: string) {
    const site = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true },
    });
    if (!site) throw Object.assign(new Error('Website not found.'), { statusCode: 404 });

    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const prev7dStart = new Date(last24h.getTime() - 7 * 24 * 60 * 60 * 1000);
    const targetConversions = await getConfiguredConversionEvents([site.id]);

    const [
      sessions24h,
      bounces24h,
      conversions24h,
      errors24h,
      sessions7d,
      bounces7d,
      conversions7d,
      errors7d,
      rules,
    ] = await Promise.all([
      prisma.session.count({ where: { websiteId: site.id, startedAt: { gte: last24h, lte: now } } }),
      prisma.session.count({
        where: { websiteId: site.id, startedAt: { gte: last24h, lte: now }, isBounce: true },
      }),
      prisma.trackingEvent.count({
        where: { websiteId: site.id, timestamp: { gte: last24h, lte: now }, eventName: { in: targetConversions } },
      }),
      prisma.trackingEvent.count({
        where: { websiteId: site.id, timestamp: { gte: last24h, lte: now }, eventName: 'js_error' },
      }),
      prisma.session.count({ where: { websiteId: site.id, startedAt: { gte: prev7dStart, lt: last24h } } }),
      prisma.session.count({
        where: { websiteId: site.id, startedAt: { gte: prev7dStart, lt: last24h }, isBounce: true },
      }),
      prisma.trackingEvent.count({
        where: {
          websiteId: site.id,
          timestamp: { gte: prev7dStart, lt: last24h },
          eventName: { in: targetConversions },
        },
      }),
      prisma.trackingEvent.count({
        where: { websiteId: site.id, timestamp: { gte: prev7dStart, lt: last24h }, eventName: 'js_error' },
      }),
      prisma.analyticsAlertRule.findMany({
        where: { websiteId: site.id, organizationId, isActive: true },
      }),
    ]);

    const baselineSessions = sessions7d / 7;
    const baselineBounceRate = sessions7d > 0 ? (bounces7d / sessions7d) * 100 : 0;
    const currentBounceRate = sessions24h > 0 ? (bounces24h / sessions24h) * 100 : 0;
    const baselineConversions = conversions7d / 7;
    const baselineErrors = errors7d / 7;

    const checks =
      rules.length > 0
        ? rules
        : [
            { id: null, name: 'Traffic Drop Monitor', metric: 'TRAFFIC_DROP', thresholdPct: 35 },
            { id: null, name: 'Bounce Rate Spike Monitor', metric: 'BOUNCE_SPIKE', thresholdPct: 20 },
            { id: null, name: 'JS Error Spike Monitor', metric: 'ERROR_SPIKE', thresholdPct: 50 },
          ];

    const createdAlerts = [];

    for (const rule of checks) {
      let triggered = false;
      let currentValue = 0;
      let baselineValue = 0;
      let deltaPct = 0;
      let title = '';
      let message = '';
      let severity: 'INFO' | 'WARNING' | 'CRITICAL' = 'WARNING';

      if (rule.metric === 'TRAFFIC_DROP' && baselineSessions >= 3) {
        currentValue = sessions24h;
        baselineValue = Number(baselineSessions.toFixed(1));
        deltaPct = Math.round(((currentValue - baselineValue) / baselineValue) * 100);
        if (deltaPct <= -rule.thresholdPct) {
          triggered = true;
          severity = deltaPct <= -50 ? 'CRITICAL' : 'WARNING';
          title = `Traffic dropped ${Math.abs(deltaPct)}% on ${site.name}`;
          message = `Last 24h recorded ${currentValue} sessions vs ${baselineValue}/day 7-day baseline.`;
        }
      } else if (rule.metric === 'BOUNCE_SPIKE' && sessions24h >= 3 && baselineBounceRate > 0) {
        currentValue = Math.round(currentBounceRate);
        baselineValue = Math.round(baselineBounceRate);
        deltaPct = Math.round(currentValue - baselineValue);
        if (deltaPct >= rule.thresholdPct) {
          triggered = true;
          title = `Bounce rate spiked +${deltaPct}% on ${site.name}`;
          message = `Bounce rate reached ${currentValue}% in the last 24h (7-day baseline: ${baselineValue}%).`;
        }
      } else if (rule.metric === 'CONVERSION_DROP' && baselineConversions >= 1) {
        currentValue = conversions24h;
        baselineValue = Number(baselineConversions.toFixed(1));
        deltaPct = Math.round(((currentValue - baselineValue) / baselineValue) * 100);
        if (deltaPct <= -rule.thresholdPct) {
          triggered = true;
          severity = 'CRITICAL';
          title = `Conversions dropped ${Math.abs(deltaPct)}% on ${site.name}`;
          message = `Last 24h had ${currentValue} conversions vs ${baselineValue}/day baseline.`;
        }
      } else if (rule.metric === 'ERROR_SPIKE' && errors24h >= 3) {
        currentValue = errors24h;
        baselineValue = Number(Math.max(baselineErrors, 1).toFixed(1));
        deltaPct = Math.round(((currentValue - baselineValue) / baselineValue) * 100);
        if (deltaPct >= rule.thresholdPct) {
          triggered = true;
          severity = 'CRITICAL';
          title = `JS Errors spiked +${deltaPct}% on ${site.name}`;
          message = `Captured ${currentValue} JavaScript errors in the last 24h (baseline: ${baselineValue}/day).`;
        }
      }

      if (triggered) {
        const log = await prisma.analyticsAlertLog.create({
          data: {
            organizationId,
            websiteId: site.id,
            ruleId: rule.id || null,
            metric: rule.metric,
            severity,
            title,
            message,
            currentValue,
            baselineValue,
            deltaPct,
          },
        });
        if (rule.id) {
          await prisma.analyticsAlertRule.update({
            where: { id: rule.id },
            data: { lastTriggeredAt: now, lastSummary: message },
          });
        }
        createdAlerts.push(log);
      }
    }

    return {
      evaluatedAt: now,
      snapshot: {
        sessions24h,
        baselineSessionsPerDay: Number(baselineSessions.toFixed(1)),
        currentBounceRatePct: Math.round(currentBounceRate),
        baselineBounceRatePct: Math.round(baselineBounceRate),
        conversions24h,
        errors24h,
      },
      newAlertsTriggered: createdAlerts.length,
      createdAlerts,
    };
  }

  /**
   * Tier 1 & 3: CSV / JSON Report Exporter
   */
  async exportReport(
    filter: AnalyticsFilter,
    section: 'overview' | 'pages' | 'sources' | 'campaigns' | 'geo' | 'events' | 'errors',
    format: 'csv' | 'json' = 'csv'
  ) {
    let payload: unknown;
    let csv = '';

    if (section === 'pages') {
      const rows = await analyticsService.getPages(filter);
      payload = rows;
      csv = toCsv(
        ['Path', 'Title', 'Views', 'Unique Visitors', 'Avg Duration (s)', 'Bounce Rate (%)'],
        rows.map((r) => [r.path, r.title, r.views, r.uniqueVisitors, r.avgDuration, r.bounceRate])
      );
    } else if (section === 'sources') {
      const rows = await analyticsService.getSources(filter);
      payload = rows;
      csv = toCsv(
        ['Source', 'Sessions', 'Share (%)', 'Bounce Rate (%)', 'Conversions', 'Conversion Rate (%)'],
        rows.map((r) => [r.name, r.sessions, r.percentage, r.bounceRate, r.conversions, r.conversionRate])
      );
    } else if (section === 'campaigns') {
      const rows = await this.getCampaigns(filter);
      payload = rows;
      csv = toCsv(
        ['Source', 'Medium', 'Campaign', 'Sessions', 'Unique Visitors', 'Bounce Rate (%)', 'Conversions', 'Conv Rate (%)'],
        rows.map((r) => [
          r.source,
          r.medium,
          r.campaign,
          r.sessions,
          r.uniqueVisitors,
          r.bounceRate,
          r.conversions,
          r.conversionRate,
        ])
      );
    } else if (section === 'geo') {
      const geo = await this.getGeoBreakdown(filter);
      payload = geo;
      csv = toCsv(
        ['Country', 'Sessions', 'Visitors', 'Bounce Rate (%)', 'Share (%)'],
        geo.countries.map((c) => [c.name, c.sessions, c.visitors, c.bounceRate, c.percentage])
      );
    } else if (section === 'events') {
      const rows = await analyticsService.getEvents(filter);
      payload = rows;
      csv = toCsv(
        ['Event Name', 'Hits', 'Share (%)'],
        rows.map((r) => [r.eventName, r.count, r.percentage])
      );
    } else if (section === 'errors') {
      const health = await this.getTechHealth(filter);
      payload = health;
      csv = toCsv(
        ['Error Message', 'Type', 'Path', 'Occurrences', 'Affected Sessions', 'Last Seen'],
        health.errors.map((e) => [e.message, e.errorType, e.path, e.occurrences, e.affectedSessions, e.lastSeen])
      );
    } else {
      const ov = await analyticsService.getOverview(filter);
      payload = ov;
      csv = toCsv(
        [
          'Unique Visitors',
          'Sessions',
          'Pageviews',
          'Pages/Session',
          'Bounce Rate (%)',
          'Avg Duration (s)',
          'Conversions',
          'Conversion Rate (%)',
        ],
        [
          [
            ov.uniqueVisitors,
            ov.totalSessions,
            ov.totalPageViews,
            ov.pagesPerSession,
            ov.bounceRate,
            ov.avgSessionDuration,
            ov.totalConversions,
            ov.conversionRate,
          ],
        ]
      );
    }

    return { format, section, csv, data: payload };
  }

  /**
   * Tier 3: Ask Analytics AI Copilot
   */
  async askAnalyticsCopilot(filter: AnalyticsFilter, question: string) {
    const [overview, sources, pages, campaigns, funnel, engagement, heatmap, health] = await Promise.all([
      analyticsService.getOverview(filter),
      analyticsService.getSources(filter),
      analyticsService.getPages(filter),
      this.getCampaigns(filter),
      analyticsService.getFunnel(filter),
      this.getBehaviourEngagement(filter),
      this.getActivityHeatmap(filter),
      this.getTechHealth(filter),
    ]);

    const snapshot = {
      range: filter.range || '30d',
      overview,
      topSources: sources.slice(0, 8),
      topPages: pages.slice(0, 10),
      topCampaigns: campaigns.slice(0, 6),
      funnel,
      scrollDistribution: engagement.scrollDistribution,
      topCtas: engagement.topCtas.slice(0, 8),
      rageClicks: engagement.rageClicks.slice(0, 5),
      peakActivitySlot: heatmap.peakSlot,
      webVitals: health.vitals,
      topErrors: health.errors.slice(0, 5),
    };

    try {
      const response = await aiEngineService.invokeIntelligenceEndpoint<{
        answer: string;
        highlights: string[];
        suggested_actions: string[];
        ai_meta: {
          provider_used: string;
          model_used: string;
          is_llm_generated: boolean;
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens: number;
          duration_ms: number;
        };
      }>({
        organizationId: filter.organizationId,
        websiteId: filter.websiteId,
        module: 'ANALYTICS_COPILOT',
        endpointPath: '/api/ai/intelligence/analytics-copilot',
        payload: {
          question,
          analytics_snapshot: snapshot,
        },
      });

      return {
        question,
        answer: response.answer,
        highlights: response.highlights || [],
        suggestedActions: response.suggested_actions || [],
        provider: response.ai_meta?.provider_used || 'ai',
      };
    } catch {
      // Clean deterministic fallback if Python AI microservice is offline
      return this.buildDeterministicCopilotAnswer(question, snapshot);
    }
  }

  private buildDeterministicCopilotAnswer(
    question: string,
    snapshot: {
      overview: Awaited<ReturnType<typeof analyticsService.getOverview>>;
      topSources: Array<{ name: string; sessions: number; bounceRate: number; conversions: number }>;
      topPages: Array<{ path: string; views: number; avgDuration: number; bounceRate: number }>;
      funnel: Array<{ step: string; count: number; percentage: number }>;
      scrollDistribution: Array<{ milestone: number; percentage: number }>;
      topCtas: Array<{ label: string; clicks: number; path: string }>;
      peakActivitySlot: { day: string; hour: number; sessions: number } | null;
      topErrors: Array<{ message: string; occurrences: number }>;
    }
  ) {
    const q = question.toLowerCase();
    const ov = snapshot.overview;
    const topPage = snapshot.topPages[0];
    const topSrc = snapshot.topSources[0];
    const highlights: string[] = [
      `${ov.uniqueVisitors} unique visitors across ${ov.totalSessions} sessions (${ov.bounceRate}% bounce rate, ${ov.conversionRate}% conversion rate).`,
    ];
    const suggestedActions: string[] = [];

    let answer = `Over the selected period, your site recorded ${ov.uniqueVisitors} unique visitors, ${ov.totalSessions} sessions, and ${ov.totalPageViews} pageviews with a ${ov.bounceRate}% bounce rate and ${ov.conversionRate}% conversion rate.`;

    if (q.includes('bounce') || q.includes('drop') || q.includes('exit')) {
      const highBounce = [...snapshot.topPages].sort((a, b) => b.bounceRate - a.bounceRate)[0];
      answer = `Overall bounce rate is ${ov.bounceRate}% (${ov.deltas?.bounceRate ?? 0}% vs previous period). ${
        highBounce
          ? `The highest-bounce page is "${highBounce.path}" at ${highBounce.bounceRate}% across ${highBounce.views} views.`
          : ''
      }`;
      suggestedActions.push('Add stronger internal CTAs or faster above-the-fold clarity on high-bounce landing pages.');
    } else if (q.includes('source') || q.includes('channel') || q.includes('traffic') || q.includes('campaign')) {
      answer = topSrc
        ? `Your top traffic source is ${topSrc.name} with ${topSrc.sessions} sessions (${topSrc.bounceRate}% bounce rate, ${topSrc.conversions} conversions).`
        : 'No traffic sources have been captured yet.';
      suggestedActions.push('Double down on channels with lower bounce rates and track UTM parameters on paid campaigns.');
    } else if (q.includes('page') || q.includes('time') || q.includes('scroll')) {
      answer = topPage
        ? `Top page is "${topPage.path}" with ${topPage.views} views and ${topPage.avgDuration}s average time. ${
            snapshot.scrollDistribution[1]
              ? `${snapshot.scrollDistribution[1].percentage}% of sessions scroll past 50%.`
              : ''
          }`
        : 'No pageviews recorded yet.';
    } else if (q.includes('convert') || q.includes('funnel') || q.includes('goal') || q.includes('lead')) {
      const lastStep = snapshot.funnel[snapshot.funnel.length - 1];
      answer = `You recorded ${ov.totalConversions} total conversions (${ov.conversionRate}% session conversion rate). ${
        lastStep ? `Final funnel step "${lastStep.step}" reached ${lastStep.count} sessions (${lastStep.percentage}%).` : ''
      }`;
      suggestedActions.push('Configure a Custom Funnel matching your key URLs (e.g. /projects -> /contact) and form_submit events.');
    } else if (q.includes('error') || q.includes('slow') || q.includes('speed') || q.includes('vital')) {
      const topErr = snapshot.topErrors[0];
      answer = topErr
        ? `Top JavaScript error is "${topErr.message}" (${topErr.occurrences} occurrences).`
        : 'No runtime JS errors or slow Web Vitals issues detected yet.';
    }

    if (snapshot.peakActivitySlot) {
      highlights.push(
        `Peak traffic time: ${snapshot.peakActivitySlot.day} around ${snapshot.peakActivitySlot.hour}:00 (${snapshot.peakActivitySlot.sessions} sessions).`
      );
    }
    if (snapshot.topCtas[0]) {
      highlights.push(`Most clicked CTA: "${snapshot.topCtas[0].label}" (${snapshot.topCtas[0].clicks} clicks).`);
    }
    if (suggestedActions.length === 0) {
      suggestedActions.push('Review the Funnel & Behaviour tabs to optimize your highest-traffic landing pages.');
    }

    return {
      question,
      answer,
      highlights,
      suggestedActions,
      provider: 'deterministic-fallback',
    };
  }
}

export const analyticsAdvancedService = new AnalyticsAdvancedService();
