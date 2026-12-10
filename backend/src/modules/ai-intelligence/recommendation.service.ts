import { AIModuleType, AIPriority, AIRecommendationStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { analyticsService, AnalyticsFilter } from '../analytics/analytics.service';
import { aiEngineService, AIExecutionMeta } from './ai-engine.service';

interface RecommendationAIResponse {
  recommendations: Array<{
    title: string;
    description: string;
    reason: string;
    supporting_data: Record<string, unknown>;
    expected_benefit: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    suggested_action: string;
    related_page?: string | null;
    category: string;
  }>;
  ai_meta: AIExecutionMeta;
}

export class RecommendationService {
  async listRecommendations(
    websiteId: string,
    organizationId: string,
    filters?: { priority?: string; status?: string; category?: string }
  ) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true, url: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const items = await prisma.businessRecommendation.findMany({
      where: {
        websiteId,
        organizationId,
        ...(filters?.priority ? { priority: filters.priority as AIPriority } : {}),
        ...(filters?.status ? { status: filters.status as AIRecommendationStatus } : {}),
        ...(filters?.category ? { category: filters.category } : {}),
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    });

    return { website, recommendations: items };
  }

  async generateRecommendations(
    websiteId: string,
    organizationId: string,
    range: AnalyticsFilter['range'] = '30d'
  ) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: { include: { industry: true } },
        businessContext: true,
        behaviourReports: { orderBy: { generatedAt: 'desc' }, take: 1 },
      },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const filter: AnalyticsFilter = { organizationId, websiteId, range };
    const [overview, pages, sources, funnel, events] = await Promise.all([
      analyticsService.getOverview(filter),
      analyticsService.getPages(filter),
      analyticsService.getSources(filter),
      analyticsService.getFunnel(filter),
      analyticsService.getEvents(filter),
    ]);

    if (overview.totalSessions === 0 && pages.length === 0 && events.length === 0) {
      throw Object.assign(
        new Error(
          'Insufficient analytics data to generate data-backed recommendations. Collect real site events first.'
        ),
        { statusCode: 400 }
      );
    }

    const aiResult = await aiEngineService.invokeIntelligenceEndpoint<RecommendationAIResponse>({
      organizationId,
      websiteId,
      module: AIModuleType.RECOMMENDATIONS,
      endpointPath: '/api/ai/intelligence/recommendations',
      payload: {
        website_id: website.id,
        website_name: website.name,
        website_url: website.url,
        industry: website.businessProfile?.industry?.name || 'Other',
        business_context: website.businessContext
          ? {
              industrySummary: website.businessContext.industrySummary,
              businessModel: website.businessContext.businessModel,
              businessGoals: website.businessContext.businessGoalsJson,
            }
          : {},
        overview,
        pages: pages.slice(0, 12),
        sources: sources.slice(0, 8),
        funnel,
        events: events.slice(0, 12),
        behaviour_summary: website.behaviourReports[0]?.summary || undefined,
      },
    });

    const providerLabel = aiResult.ai_meta.is_llm_generated
      ? `${aiResult.ai_meta.provider_used}:${aiResult.ai_meta.model_used}`
      : aiResult.ai_meta.provider_used;

    const created = await prisma.$transaction(async (tx) => {
      // Clear previous PENDING AI suggestions so users see fresh non-duplicated actions while keeping APPLIED/IN_PROGRESS/DISMISSED history
      await tx.businessRecommendation.deleteMany({
        where: { websiteId, organizationId, status: AIRecommendationStatus.PENDING },
      });

      const saved = [];
      for (const rec of aiResult.recommendations) {
        const prio = (['HIGH', 'MEDIUM', 'LOW'].includes(rec.priority) ? rec.priority : 'MEDIUM') as AIPriority;
        const row = await tx.businessRecommendation.create({
          data: {
            websiteId,
            organizationId,
            title: rec.title,
            description: rec.description,
            reason: rec.reason,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            supportingData: rec.supporting_data as any,
            expectedBenefit: rec.expected_benefit,
            priority: prio,
            suggestedAction: rec.suggested_action,
            relatedPage: rec.related_page || null,
            category: rec.category || 'CONVERSION',
            status: AIRecommendationStatus.PENDING,
            providerUsed: providerLabel,
          },
        });
        saved.push(row);
      }
      return saved;
    });

    return {
      website: { id: website.id, name: website.name, url: website.url },
      recommendations: created,
      aiMeta: aiResult.ai_meta,
    };
  }

  async updateStatus(id: string, organizationId: string, status: AIRecommendationStatus) {
    const existing = await prisma.businessRecommendation.findFirst({
      where: { id, organizationId },
      select: { id: true },
    });
    if (!existing) {
      throw Object.assign(new Error('Recommendation not found in this organization.'), { statusCode: 404 });
    }

    return prisma.businessRecommendation.update({
      where: { id: existing.id },
      data: { status },
    });
  }
}

export const recommendationService = new RecommendationService();
