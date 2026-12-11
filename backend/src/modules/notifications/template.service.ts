import {
  AIModuleType,
  CommunicationChannel,
  PersonalizationApprovalStatus,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { aiEngineService, AIExecutionMeta } from '../ai-intelligence/ai-engine.service';

export const ALLOWED_TEMPLATE_VARIABLES = [
  'business_name',
  'business_owner',
  'customer_name',
  'customer_email',
  'customer_phone',
  'lead_id',
  'lead_status',
  'assigned_to',
  'product_name',
  'service_name',
  'appointment_date',
  'appointment_time',
] as const;

interface AITemplateGenResponse {
  suggested_name: string;
  subject?: string | null;
  body: string;
  variables_used: string[];
  meta_template_note?: string | null;
  ai_meta: AIExecutionMeta;
}

export class TemplateService {
  /**
   * Extract {{variable}} placeholders and validate they belong to the safe allowlist.
   */
  extractAndValidateVariables(text: string): { valid: boolean; variables: string[]; invalid: string[] } {
    const matches = new Set<string>();
    const regex = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      matches.add(m[1]);
    }
    const vars = Array.from(matches);
    const allowedSet = new Set<string>(ALLOWED_TEMPLATE_VARIABLES);
    const invalid = vars.filter((v) => !allowedSet.has(v));
    return { valid: invalid.length === 0, variables: vars, invalid };
  }

  /**
   * Safely render {{variable}} placeholders, escaping HTML characters when rendering HTML emails.
   */
  renderTemplateText(templateText: string, values: Record<string, unknown>, escapeHtml = false): string {
    const escapeVal = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    return templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_full, key) => {
      const raw = values[key];
      const str = raw !== undefined && raw !== null ? String(raw) : '';
      return escapeHtml ? escapeVal(str) : str;
    });
  }

  async listTemplates(
    organizationId: string,
    filters?: { channel?: CommunicationChannel; category?: string; activeOnly?: boolean; websiteId?: string }
  ) {
    return prisma.notificationTemplate.findMany({
      where: {
        organizationId,
        ...(filters?.channel ? { channel: filters.channel } : {}),
        ...(filters?.category ? { category: filters.category } : {}),
        ...(filters?.activeOnly ? { isActive: true } : {}),
        ...(filters?.websiteId
          ? { OR: [{ websiteId: filters.websiteId }, { websiteId: null }] }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async createTemplate(
    organizationId: string,
    dto: {
      websiteId?: string;
      name: string;
      channel: CommunicationChannel;
      category?: string;
      language?: string;
      tone?: string;
      subject?: string;
      body: string;
      metaTemplateName?: string;
      metaLanguageCode?: string;
      dltTemplateId?: string;
      isActive?: boolean;
    }
  ) {
    const varCheck = this.extractAndValidateVariables(`${dto.subject || ''} ${dto.body}`);
    if (!varCheck.valid) {
      throw Object.assign(
        new Error(`Unsupported template variables: ${varCheck.invalid.join(', ')}`),
        { statusCode: 400 }
      );
    }

    if (dto.channel === CommunicationChannel.WHATSAPP && !dto.metaTemplateName) {
      throw Object.assign(
        new Error('WhatsApp templates must specify a Meta approved template name (metaTemplateName).'),
        { statusCode: 400 }
      );
    }

    return prisma.notificationTemplate.create({
      data: {
        organizationId,
        websiteId: dto.websiteId || null,
        name: dto.name,
        channel: dto.channel,
        category: dto.category || 'LEAD',
        language: dto.language || 'English',
        tone: dto.tone || 'Professional',
        subject: dto.subject || null,
        body: dto.body,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        variablesJson: varCheck.variables as any,
        metaTemplateName: dto.metaTemplateName || null,
        metaLanguageCode: dto.metaLanguageCode || 'en_US',
        metaApprovalStatus: dto.channel === CommunicationChannel.WHATSAPP ? 'PENDING' : null,
        dltTemplateId: dto.dltTemplateId || null,
        isAiGenerated: false,
        approvalStatus: PersonalizationApprovalStatus.APPROVED,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateTemplate(
    organizationId: string,
    templateId: string,
    dto: Partial<{
      name: string;
      category: string;
      language: string;
      tone: string;
      subject: string;
      body: string;
      metaTemplateName: string;
      metaLanguageCode: string;
      dltTemplateId: string;
      isActive: boolean;
    }>
  ) {
    const existing = await prisma.notificationTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!existing) {
      throw Object.assign(new Error('Template not found in your organization.'), { statusCode: 404 });
    }

    const nextSubject = dto.subject !== undefined ? dto.subject : existing.subject || '';
    const nextBody = dto.body !== undefined ? dto.body : existing.body;
    const varCheck = this.extractAndValidateVariables(`${nextSubject} ${nextBody}`);
    if (!varCheck.valid) {
      throw Object.assign(
        new Error(`Unsupported template variables: ${varCheck.invalid.join(', ')}`),
        { statusCode: 400 }
      );
    }

    if (dto.isActive === true && existing.approvalStatus !== PersonalizationApprovalStatus.APPROVED) {
      throw Object.assign(
        new Error('AI-generated templates must be explicitly approved before activation.'),
        { statusCode: 400 }
      );
    }

    return prisma.notificationTemplate.update({
      where: { id: existing.id },
      data: {
        ...dto,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        variablesJson: varCheck.variables as any,
      },
    });
  }

  async duplicateTemplate(organizationId: string, templateId: string) {
    const existing = await prisma.notificationTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!existing) {
      throw Object.assign(new Error('Template not found in your organization.'), { statusCode: 404 });
    }

    return prisma.notificationTemplate.create({
      data: {
        organizationId,
        websiteId: existing.websiteId,
        name: `${existing.name} (Copy)`,
        channel: existing.channel,
        category: existing.category,
        language: existing.language,
        tone: existing.tone,
        subject: existing.subject,
        body: existing.body,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        variablesJson: existing.variablesJson as any,
        metaTemplateName: existing.metaTemplateName,
        metaLanguageCode: existing.metaLanguageCode,
        dltTemplateId: existing.dltTemplateId,
        isAiGenerated: existing.isAiGenerated,
        approvalStatus: existing.approvalStatus,
        isActive: false,
      },
    });
  }

  async deleteTemplate(organizationId: string, templateId: string) {
    const existing = await prisma.notificationTemplate.findFirst({
      where: { id: templateId, organizationId },
      select: { id: true },
    });
    if (!existing) {
      throw Object.assign(new Error('Template not found in your organization.'), { statusCode: 404 });
    }
    await prisma.notificationTemplate.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  async previewTemplate(
    organizationId: string,
    templateId: string,
    sampleVariables?: Record<string, unknown>
  ) {
    const template = await prisma.notificationTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!template) {
      throw Object.assign(new Error('Template not found in your organization.'), { statusCode: 404 });
    }

    const defaults: Record<string, string> = {
      business_name: 'Acme Solar Solutions',
      business_owner: 'Adarsh',
      customer_name: 'Priya Sharma',
      customer_email: 'priya@example.com',
      customer_phone: '+919876543210',
      lead_id: 'LD-1042',
      lead_status: 'NEW',
      assigned_to: 'Rahul Patil',
      product_name: '5kW Rooftop Solar Kit',
      service_name: 'Site Assessment',
      appointment_date: '2026-12-15',
      appointment_time: '11:00 AM',
      ...(sampleVariables || {}),
    };

    const escapeHtml = template.channel === CommunicationChannel.EMAIL;
    return {
      subject: template.subject ? this.renderTemplateText(template.subject, defaults, false) : null,
      body: this.renderTemplateText(template.body, defaults, escapeHtml),
      variables: template.variablesJson || [],
    };
  }

  /**
   * Generate a notification template using the existing Phase 3 AI engine.
   * Always saved with approvalStatus = PENDING_REVIEW & isActive = false until approved!
   */
  async generateWithAI(
    organizationId: string,
    dto: {
      websiteId?: string;
      prompt: string;
      channel: CommunicationChannel;
      purpose?: string;
      customerType?: string;
      tone?: string;
      language?: string;
      category?: string;
    }
  ) {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    const website = dto.websiteId
      ? await prisma.website.findFirst({
          where: { id: dto.websiteId, organizationId },
          include: { businessProfile: { include: { industry: true } } },
        })
      : await prisma.website.findFirst({
          where: { organizationId },
          include: { businessProfile: { include: { industry: true } } },
        });

    const aiRes = await aiEngineService.invokeIntelligenceEndpoint<AITemplateGenResponse>({
      organizationId,
      websiteId: website?.id,
      module: AIModuleType.RECOMMENDATIONS,
      endpointPath: '/api/ai/intelligence/notification-template',
      payload: {
        business_name: website?.businessName || website?.name || org?.name || 'Business',
        industry: website?.businessProfile?.industry?.name || 'General Business',
        business_description: website?.businessProfile?.businessDescription || website?.description || '',
        channel: dto.channel,
        purpose: dto.purpose || 'Lead Confirmation',
        customer_type: dto.customerType || 'Prospective Customer',
        tone: dto.tone || 'Professional',
        language: dto.language || 'English',
        prompt: dto.prompt,
      },
    });

    const template = await prisma.notificationTemplate.create({
      data: {
        organizationId,
        websiteId: website?.id || null,
        name: aiRes.suggested_name,
        channel: dto.channel,
        category: dto.category || 'LEAD',
        language: dto.language || 'English',
        tone: dto.tone || 'Professional',
        subject: aiRes.subject || null,
        body: aiRes.body,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        variablesJson: aiRes.variables_used as any,
        metaTemplateName:
          dto.channel === CommunicationChannel.WHATSAPP
            ? aiRes.suggested_name.toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 60)
            : null,
        metaLanguageCode: dto.language?.toLowerCase().includes('hindi')
          ? 'hi'
          : dto.language?.toLowerCase().includes('marathi')
            ? 'mr'
            : 'en_US',
        metaApprovalStatus: dto.channel === CommunicationChannel.WHATSAPP ? 'DRAFT_NEEDS_META_APPROVAL' : null,
        isAiGenerated: true,
        approvalStatus: PersonalizationApprovalStatus.PENDING_REVIEW,
        isActive: false, // Must be approved before activation
      },
    });

    return {
      template,
      complianceNote: aiRes.meta_template_note,
      aiMeta: aiRes.ai_meta,
    };
  }

  async approveTemplate(organizationId: string, templateId: string, decision: 'APPROVED' | 'REJECTED') {
    const existing = await prisma.notificationTemplate.findFirst({
      where: { id: templateId, organizationId },
    });
    if (!existing) {
      throw Object.assign(new Error('Template not found in your organization.'), { statusCode: 404 });
    }

    return prisma.notificationTemplate.update({
      where: { id: existing.id },
      data: {
        approvalStatus:
          decision === 'APPROVED'
            ? PersonalizationApprovalStatus.APPROVED
            : PersonalizationApprovalStatus.REJECTED,
        isActive: decision === 'APPROVED',
      },
    });
  }
}

export const templateService = new TemplateService();
