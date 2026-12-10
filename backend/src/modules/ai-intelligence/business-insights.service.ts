import { AIModuleType, AIPriority, InsightPeriodType } from '@prisma/client';
import { prisma } from '../../config/database';
import { analyticsService } from '../analytics/analytics.service';
import { aiEngineService, AIExecutionMeta } from './ai-engine.service';

interface BusinessInsightAIResponse {
  insight_title: string;
  summary: string;
  opportunity_or_problem: string;
  recommended_action: string;
  action_plan: string[];
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  confidence_level: number;
  ai_meta: AIExecutionMeta;
}

export class BusinessInsightsService {
  private getPeriodWindows(periodType: InsightPeriodType) {
    const now = new Date();
    const currEnd = new Date(now);
    const currStart = new Date(now);
    const prevEnd = new Date(now);
    const prevStart = new Date(now);

    let days = 7;
    if (periodType === InsightPeriodType.DAILY) days = 1;
    else if (periodType === InsightPeriodType.MONTHLY) days = 30;

    currStart.setDate(currStart.getDate() - days);
    prevEnd.setDate(prevEnd.getDate() - days);
    prevStart.setDate(prevStart.getDate() - days * 2);

    return {
      periodStart: currStart,
      periodEnd: currEnd,
      prevStart,
      prevEnd,
      periodLabel:
        periodType === InsightPeriodType.DAILY
          ? 'Last 24 Hours'
          : periodType === InsightPeriodType.WEEKLY
            ? 'Last 7 Days'
            : 'Last 30 Days',
    };
  }

  async listHistory(websiteId: string, organizationId: string, periodType?: InsightPeriodType) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true, url: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const reports = await prisma.businessInsightReport.findMany({
      where: {
        websiteId,
        organizationId,
        ...(periodType ? { periodType } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return { website, reports };
  }

  async generateReport(
    websiteId: string,
    organizationId: string,
    periodType: InsightPeriodType = InsightPeriodType.WEEKLY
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

    const { periodStart, periodEnd, prevStart, prevEnd, periodLabel } = this.getPeriodWindows(periodType);

    const [currentMetrics, previousMetrics, topPages, topEvents] = await Promise.all([
      analyticsService.getOverview({
        organizationId,
        websiteId,
        range: 'custom',
        startDate: periodStart.toISOString(),
        endDate: periodEnd.toISOString(),
      }),
      analyticsService.getOverview({
        organizationId,
        websiteId,
        range: 'custom',
        startDate: prevStart.toISOString(),
        endDate: prevEnd.toISOString(),
      }),
      analyticsService.getPages({
        organizationId,
        websiteId,
        range: 'custom',
        startDate: periodStart.toISOString(),
        endDate: periodEnd.toISOString(),
      }),
      analyticsService.getEvents({
        organizationId,
        websiteId,
        range: 'custom',
        startDate: periodStart.toISOString(),
        endDate: periodEnd.toISOString(),
      }),
    ]);

    if (currentMetrics.totalSessions === 0 && currentMetrics.totalPageViews === 0) {
      throw Object.assign(
        new Error(
          `Insufficient real tracking data during ${periodLabel} (${periodType}) to generate Business Insights.`
        ),
        { statusCode: 400 }
      );
    }

    // Statistical performance anomaly detection comparing current vs previous period
    const anomalies: Array<{ type: string; severity: string; message: string }> = [];
    if (previousMetrics.totalSessions >= 3) {
      const trafficDeltaPct =
        ((currentMetrics.totalSessions - previousMetrics.totalSessions) / previousMetrics.totalSessions) * 100;
      if (trafficDeltaPct <= -30) {
        anomalies.push({
          type: 'TRAFFIC_DROP',
          severity: 'HIGH',
          message: `Session volume dropped ${Math.abs(Math.round(trafficDeltaPct))}% (${previousMetrics.totalSessions} -> ${currentMetrics.totalSessions}) vs previous period.`,
        });
      } else if (trafficDeltaPct >= 40) {
        anomalies.push({
          type: 'TRAFFIC_SURGE',
          severity: 'MEDIUM',
          message: `Session volume surged +${Math.round(trafficDeltaPct)}% (${previousMetrics.totalSessions} -> ${currentMetrics.totalSessions}) vs previous period.`,
        });
      }
      const bounceDelta = currentMetrics.bounceRate - previousMetrics.bounceRate;
      if (bounceDelta >= 15) {
        anomalies.push({
          type: 'BOUNCE_SPIKE',
          severity: 'HIGH',
          message: `Bounce rate increased by +${bounceDelta} percentage points (${previousMetrics.bounceRate}% -> ${currentMetrics.bounceRate}%).`,
        });
      }
    } else if (currentMetrics.bounceRate >= 70) {
      anomalies.push({
        type: 'HIGH_BOUNCE',
        severity: 'MEDIUM',
        message: `Observed elevated bounce rate of ${currentMetrics.bounceRate}% during ${periodLabel}.`,
      });
    }

    const aiResult = await aiEngineService.invokeIntelligenceEndpoint<BusinessInsightAIResponse>({
      organizationId,
      websiteId,
      module: AIModuleType.BUSINESS_INSIGHTS,
      endpointPath: '/api/ai/intelligence/business-insights',
      payload: {
        website_id: website.id,
        website_name: website.name,
        website_url: website.url,
        industry: website.businessProfile?.industry?.name || 'Other',
        period_type: periodType,
        period_label: periodLabel,
        current_metrics: currentMetrics,
        previous_metrics: previousMetrics,
        top_pages: topPages.slice(0, 8),
        top_events: topEvents.slice(0, 8),
        anomalies_detected: anomalies,
        business_context: website.businessContext
          ? {
              industrySummary: website.businessContext.industrySummary,
              businessModel: website.businessContext.businessModel,
              kpis: website.businessContext.kpisJson,
            }
          : {},
      },
    });

    const providerLabel = aiResult.ai_meta.is_llm_generated
      ? `${aiResult.ai_meta.provider_used}:${aiResult.ai_meta.model_used}`
      : aiResult.ai_meta.provider_used;

    const prio = (['HIGH', 'MEDIUM', 'LOW'].includes(aiResult.priority)
      ? aiResult.priority
      : 'MEDIUM') as AIPriority;

    const report = await prisma.businessInsightReport.create({
      data: {
        websiteId,
        organizationId,
        periodType,
        periodStart,
        periodEnd,
        insightTitle: aiResult.insight_title,
        summary: aiResult.summary,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supportingMetrics: currentMetrics as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        comparisonMetrics: previousMetrics as any,
        opportunityOrProblem: aiResult.opportunity_or_problem,
        recommendedAction: aiResult.recommended_action,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        actionPlanJson: aiResult.action_plan as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        anomaliesJson: anomalies as any,
        priority: prio,
        confidenceLevel: aiResult.confidence_level,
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

export const businessInsightsService = new BusinessInsightsService();
