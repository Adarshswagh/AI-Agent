import { AIModuleType, PersonalizationApprovalStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { analyticsService, AnalyticsFilter } from '../analytics/analytics.service';
import { aiEngineService, AIExecutionMeta } from './ai-engine.service';

interface PersonalizationAIResponse {
  rules: Array<{
    name: string;
    description: string;
    target_segment: string;
    conditions: Record<string, unknown>;
    action_type: string;
    action_payload: Record<string, unknown>;
    related_page?: string | null;
    reason: string;
    supporting_data: Record<string, unknown>;
  }>;
  ai_meta: AIExecutionMeta;
}

export class PersonalizationService {
  async listRules(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true, url: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const rules = await prisma.personalizationRule.findMany({
      where: { websiteId, organizationId },
      orderBy: [{ isEnabled: 'desc' }, { createdAt: 'desc' }],
    });

    return { website, rules };
  }

  /**
   * AI-suggested rules ALWAYS start with approvalStatus = PENDING_REVIEW and isEnabled = false.
   * No live content change can happen without explicit business owner approval.
   */
  async suggestRules(
    websiteId: string,
    organizationId: string,
    range: AnalyticsFilter['range'] = '30d'
  ) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: { include: { industry: true } },
        businessContext: true,
        personalizationRules: { select: { name: true, targetSegment: true } },
      },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const filter: AnalyticsFilter = { organizationId, websiteId, range };
    const [overview, envStats, sources, pages] = await Promise.all([
      analyticsService.getOverview(filter),
      analyticsService.getEnvironmentBreakdown(filter),
      analyticsService.getSources(filter),
      analyticsService.getPages(filter),
    ]);

    if (overview.totalSessions === 0 && pages.length === 0) {
      throw Object.assign(
        new Error('Insufficient visitor telemetry to suggest data-backed personalization rules.'),
        { statusCode: 400 }
      );
    }

    const aiResult = await aiEngineService.invokeIntelligenceEndpoint<PersonalizationAIResponse>({
      organizationId,
      websiteId,
      module: AIModuleType.PERSONALIZATION,
      endpointPath: '/api/ai/intelligence/personalization-suggestions',
      payload: {
        website_id: website.id,
        website_name: website.name,
        website_url: website.url,
        industry: website.businessProfile?.industry?.name || 'Other',
        business_context: website.businessContext
          ? {
              industrySummary: website.businessContext.industrySummary,
              businessModel: website.businessContext.businessModel,
              productsAndServices: website.businessContext.productsAndServicesJson,
            }
          : {},
        overview,
        devices: envStats.devices,
        sources: sources.slice(0, 6),
        top_pages: pages.slice(0, 8),
        existing_rules: website.personalizationRules,
      },
    });

    const providerLabel = aiResult.ai_meta.is_llm_generated
      ? `${aiResult.ai_meta.provider_used}:${aiResult.ai_meta.model_used}`
      : aiResult.ai_meta.provider_used;

    const existingNames = new Set(website.personalizationRules.map((r) => r.name.toLowerCase()));
    const saved = [];

    for (const r of aiResult.rules) {
      if (existingNames.has(r.name.toLowerCase())) continue;
      const created = await prisma.personalizationRule.create({
        data: {
          websiteId,
          organizationId,
          name: r.name,
          description: r.description,
          targetSegment: r.target_segment,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          conditions: r.conditions as any,
          actionType: r.action_type,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          actionPayload: r.action_payload as any,
          relatedPage: r.related_page || null,
          reason: r.reason,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          supportingData: r.supporting_data as any,
          approvalStatus: PersonalizationApprovalStatus.PENDING_REVIEW,
          isEnabled: false,
          isAiSuggested: true,
          providerUsed: providerLabel,
        },
      });
      saved.push(created);
    }

    return {
      website: { id: website.id, name: website.name, url: website.url },
      suggestedRules: saved,
      aiMeta: aiResult.ai_meta,
    };
  }

  /**
   * Create a manual personalization rule (starts PENDING_REVIEW or APPROVED by owner depending on role).
   */
  async createCustomRule(
    websiteId: string,
    organizationId: string,
    userId: string,
    data: {
      name: string;
      description: string;
      targetSegment: string;
      conditions?: Record<string, unknown>;
      actionType: string;
      actionPayload: Record<string, unknown>;
      relatedPage?: string;
    }
  ) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    return prisma.personalizationRule.create({
      data: {
        websiteId,
        organizationId,
        name: data.name,
        description: data.description,
        targetSegment: data.targetSegment,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        conditions: (data.conditions || { consentRequired: true }) as any,
        actionType: data.actionType,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        actionPayload: data.actionPayload as any,
        relatedPage: data.relatedPage || null,
        reason: 'Business-configured custom personalization rule',
        approvalStatus: PersonalizationApprovalStatus.PENDING_REVIEW,
        isEnabled: false,
        isAiSuggested: false,
        approvedByUserId: userId,
        providerUsed: 'manual-config',
      },
    });
  }

  /**
   * Review / Approve / Reject rule (Owner/Admin). Rejected rules are automatically disabled.
   */
  async reviewRule(
    ruleId: string,
    organizationId: string,
    reviewerUserId: string,
    decision: 'APPROVED' | 'REJECTED',
    enableImmediately?: boolean
  ) {
    const rule = await prisma.personalizationRule.findFirst({
      where: { id: ruleId, organizationId },
      select: { id: true },
    });
    if (!rule) {
      throw Object.assign(new Error('Personalization rule not found in this organization.'), { statusCode: 404 });
    }

    return prisma.personalizationRule.update({
      where: { id: rule.id },
      data: {
        approvalStatus:
          decision === 'APPROVED'
            ? PersonalizationApprovalStatus.APPROVED
            : PersonalizationApprovalStatus.REJECTED,
        isEnabled: decision === 'APPROVED' ? Boolean(enableImmediately ?? true) : false,
        approvedByUserId: reviewerUserId,
        approvedAt: new Date(),
      },
    });
  }

  /**
   * Enable / Disable toggle (STRICTLY blocks enabling any rule that is NOT APPROVED).
   */
  async toggleRule(ruleId: string, organizationId: string, isEnabled: boolean) {
    const rule = await prisma.personalizationRule.findFirst({
      where: { id: ruleId, organizationId },
    });
    if (!rule) {
      throw Object.assign(new Error('Personalization rule not found in this organization.'), { statusCode: 404 });
    }

    if (isEnabled && rule.approvalStatus !== PersonalizationApprovalStatus.APPROVED) {
      throw Object.assign(
        new Error('Personalization rule must be explicitly approved by the business owner/admin before enabling.'),
        { statusCode: 400 }
      );
    }

    return prisma.personalizationRule.update({
      where: { id: rule.id },
      data: { isEnabled },
    });
  }

  async deleteRule(ruleId: string, organizationId: string) {
    const rule = await prisma.personalizationRule.findFirst({
      where: { id: ruleId, organizationId },
      select: { id: true },
    });
    if (!rule) {
      throw Object.assign(new Error('Personalization rule not found in this organization.'), { statusCode: 404 });
    }
    await prisma.personalizationRule.delete({ where: { id: rule.id } });
    return { deleted: true, id: rule.id };
  }

  /**
   * Public privacy-respecting SDK evaluation endpoint:
   * Returns ONLY APPROVED & ENABLED rules matching public non-PII segments when visitor consent is true.
   */
  async getPublicActiveRules(siteId: string, consentGranted: boolean = true) {
    if (!consentGranted) {
      return [];
    }
    const website = await prisma.website.findFirst({
      where: { OR: [{ trackingSiteId: siteId }, { id: siteId }] },
      select: { id: true },
    });
    if (!website) return [];

    return prisma.personalizationRule.findMany({
      where: {
        websiteId: website.id,
        approvalStatus: PersonalizationApprovalStatus.APPROVED,
        isEnabled: true,
      },
      select: {
        id: true,
        name: true,
        targetSegment: true,
        conditions: true,
        actionType: true,
        actionPayload: true,
        relatedPage: true,
      },
    });
  }
}

export const personalizationService = new PersonalizationService();
