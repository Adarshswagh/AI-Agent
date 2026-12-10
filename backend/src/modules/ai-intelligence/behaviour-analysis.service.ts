import { AIModuleType } from '@prisma/client';
import { prisma } from '../../config/database';
import { analyticsService, AnalyticsFilter } from '../analytics/analytics.service';
import { aiEngineService, AIExecutionMeta } from './ai-engine.service';

interface BehaviourAIResponse {
  summary: string;
  high_interest_summary: string;
  inferred_intent_note: string;
  dropoff_patterns: Array<{ page: string; issue: string; metric: string }>;
  segment_insights: Array<{ segment: string; observation: string }>;
  interest_topics: string[];
  ai_meta: AIExecutionMeta;
}

export class BehaviourAnalysisService {
  async getLatestReport(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true, url: true, domain: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const reports = await prisma.behaviourAnalysisReport.findMany({
      where: { websiteId, organizationId },
      orderBy: { generatedAt: 'desc' },
      take: 10,
    });

    return { website, latestReport: reports[0] || null, history: reports };
  }

  async runAnalysis(
    websiteId: string,
    organizationId: string,
    range: AnalyticsFilter['range'] = '30d',
    startDate?: string,
    endDate?: string
  ) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: { include: { industry: true } },
        businessContext: true,
      },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const filter: AnalyticsFilter = {
      organizationId,
      websiteId,
      range,
      startDate,
      endDate,
    };

    const [overview, pages, sources, envStats, events, funnel, visitors] = await Promise.all([
      analyticsService.getOverview(filter),
      analyticsService.getPages(filter),
      analyticsService.getSources(filter),
      analyticsService.getEnvironmentBreakdown(filter),
      analyticsService.getEvents(filter),
      analyticsService.getFunnel(filter),
      analyticsService.getVisitorProfiles(filter),
    ]);

    if (overview.totalSessions === 0 && events.length === 0) {
      throw Object.assign(
        new Error(
          'Insufficient telemetry data in the selected date range. Collect real visitor activity via the Tracking SDK before running Behaviour Analysis.'
        ),
        { statusCode: 400 }
      );
    }

    // Rule-based scoring of potential high-interest visitors (strictly marked as inferred interest)
    const highInterestCandidates = visitors
      .map((v) => {
        const score =
          v.totalSessions * 15 +
          v.totalPageViews * 8 +
          v.totalEvents * 4 +
          (v.externalUserId ? 10 : 0);
        return {
          visitorId: v.id,
          anonymousId: v.anonymousId,
          displayLabel: v.externalUserId || `Visitor #${v.anonymousId.slice(0, 6).toUpperCase()}`,
          inferredInterestScore: Math.min(100, score),
          inferredInterestNote: 'Inferred from repeat visits & session depth (not confirmed purchase intent)',
          totalSessions: v.totalSessions,
          totalPageViews: v.totalPageViews,
          totalEvents: v.totalEvents,
          device: `${v.deviceType} • ${v.browser}`,
          source: v.source,
          lastSeenAt: v.lastSeenAt,
        };
      })
      .filter((c) => c.totalSessions >= 2 || c.totalPageViews >= 3 || c.totalEvents >= 4)
      .sort((a, b) => b.inferredInterestScore - a.inferredInterestScore)
      .slice(0, 12);

    const aiResult = await aiEngineService.invokeIntelligenceEndpoint<BehaviourAIResponse>({
      organizationId,
      websiteId,
      module: AIModuleType.BEHAVIOUR_ANALYSIS,
      endpointPath: '/api/ai/intelligence/behaviour-analysis',
      payload: {
        website_id: website.id,
        website_name: website.name,
        website_url: website.url,
        industry: website.businessProfile?.industry?.name || 'Other',
        date_range: range || '30d',
        business_context_summary: website.businessContext?.industrySummary || website.description || undefined,
        overview,
        top_pages: pages.slice(0, 12),
        sources: sources.slice(0, 8),
        devices: envStats.devices,
        browsers: envStats.browsers.slice(0, 6),
        operating_systems: envStats.operatingSystems.slice(0, 6),
        top_events: events.slice(0, 12),
        funnel,
        high_interest_candidates: highInterestCandidates,
      },
    });

    const providerLabel = aiResult.ai_meta.is_llm_generated
      ? `${aiResult.ai_meta.provider_used}:${aiResult.ai_meta.model_used}`
      : aiResult.ai_meta.provider_used;

    const report = await prisma.behaviourAnalysisReport.create({
      data: {
        websiteId,
        organizationId,
        dateRange: range || '30d',
        summary: aiResult.summary,
        highInterestVisitorsJson: {
          note: aiResult.inferred_intent_note,
          aiSummary: aiResult.high_interest_summary,
          candidates: highInterestCandidates,
        },
        engagementMetricsJson: {
          overview,
          topPages: pages.slice(0, 8),
          topEvents: events.slice(0, 10),
          funnel,
        },
        dropoffPatternsJson: aiResult.dropoff_patterns,
        segmentBreakdownJson: {
          devices: envStats.devices,
          browsers: envStats.browsers.slice(0, 6),
          operatingSystems: envStats.operatingSystems.slice(0, 6),
          sources: sources.slice(0, 6),
          segmentInsights: aiResult.segment_insights,
        },
        interestSignalsJson: aiResult.interest_topics,
        providerUsed: providerLabel,
      },
    });

    return {
      website: { id: website.id, name: website.name, url: website.url },
      report,
      aiMeta: aiResult.ai_meta,
    };
  }
}

export const behaviourAnalysisService = new BehaviourAnalysisService();
