import { AIModuleType } from '@prisma/client';
import { prisma } from '../../config/database';
import { aiEngineService, AIExecutionMeta } from './ai-engine.service';

interface BusinessContextPayload {
  industry_summary: string;
  business_model: string;
  target_audience: string[];
  products_and_services: string[];
  business_goals: string[];
  industry_kpis: Array<{ name: string; target_focus: string; why_it_matters: string }>;
  site_structure_summary: string;
  configuration_signals: string[];
  confidence_score: number;
  ai_meta: AIExecutionMeta;
}

export class BusinessUnderstandingService {
  /**
   * Fetch stored BusinessContext for a tenant-owned website.
   */
  async getContext(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      select: { id: true, name: true, url: true, domain: true, scanStatus: true, isConfigured: true },
    });
    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const context = await prisma.businessContext.findUnique({
      where: { websiteId },
    });

    return { website, context };
  }

  /**
   * Synthesize Website + Scan + Profile + Dynamic Fields into a structured BusinessContext via AI Engine.
   */
  async generateContext(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: { include: { industry: true } },
        scans: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        fieldValues: {
          include: { fieldDefinition: true },
        },
      },
    });

    if (!website) {
      throw Object.assign(new Error('Website not found in this organization.'), { statusCode: 404 });
    }

    const latestScan = website.scans[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const structured = (latestScan?.structuredData as Record<string, any>) || {};
    const profile = website.businessProfile;

    const dynamicFields = website.fieldValues.map((fv) => ({
      key: fv.fieldKey,
      label: fv.fieldDefinition?.fieldLabel || fv.fieldKey,
      type: fv.fieldDefinition?.fieldType || 'TEXT',
      value: fv.value,
    }));

    const aiResult = await aiEngineService.invokeIntelligenceEndpoint<BusinessContextPayload>({
      organizationId,
      websiteId,
      module: AIModuleType.BUSINESS_UNDERSTANDING,
      endpointPath: '/api/ai/intelligence/business-context',
      payload: {
        website_id: website.id,
        website_name: website.name,
        website_url: website.url,
        industry: profile?.industry?.name || 'Other',
        business_name: website.businessName || website.name,
        country: website.country || undefined,
        description: profile?.businessDescription || website.description || latestScan?.metaDescription || undefined,
        sub_industry: profile?.subIndustry || undefined,
        business_type: profile?.businessType || undefined,
        selected_categories: Array.isArray(profile?.selectedCategories) ? profile?.selectedCategories : [],
        products: Array.isArray(profile?.extractedProducts) ? profile?.extractedProducts : [],
        services: Array.isArray(profile?.extractedServices) ? profile?.extractedServices : [],
        headings: Array.isArray(structured.headings) ? structured.headings : [],
        navigation: Array.isArray(structured.navigation) ? structured.navigation : [],
        extracted_text: latestScan?.extractedText || undefined,
        dynamic_fields: dynamicFields,
      },
    });

    const providerLabel = aiResult.ai_meta.is_llm_generated
      ? `${aiResult.ai_meta.provider_used}:${aiResult.ai_meta.model_used}`
      : aiResult.ai_meta.provider_used;

    const saved = await prisma.businessContext.upsert({
      where: { websiteId },
      create: {
        websiteId,
        organizationId,
        industrySummary: aiResult.industry_summary,
        businessModel: aiResult.business_model,
        targetAudienceJson: aiResult.target_audience,
        productsAndServicesJson: aiResult.products_and_services,
        businessGoalsJson: aiResult.business_goals,
        kpisJson: aiResult.industry_kpis,
        siteStructureSummary: aiResult.site_structure_summary,
        configSignalsJson: aiResult.configuration_signals,
        confidenceScore: aiResult.confidence_score,
        providerUsed: providerLabel,
      },
      update: {
        industrySummary: aiResult.industry_summary,
        businessModel: aiResult.business_model,
        targetAudienceJson: aiResult.target_audience,
        productsAndServicesJson: aiResult.products_and_services,
        businessGoalsJson: aiResult.business_goals,
        kpisJson: aiResult.industry_kpis,
        siteStructureSummary: aiResult.site_structure_summary,
        configSignalsJson: aiResult.configuration_signals,
        confidenceScore: aiResult.confidence_score,
        providerUsed: providerLabel,
        generatedAt: new Date(),
      },
    });

    return {
      website: { id: website.id, name: website.name, url: website.url },
      context: saved,
      aiMeta: aiResult.ai_meta,
    };
  }
}

export const businessUnderstandingService = new BusinessUnderstandingService();
