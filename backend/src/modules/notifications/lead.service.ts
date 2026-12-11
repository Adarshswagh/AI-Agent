import { AssignmentMethod, Lead, LeadStatus, TeamRole } from '@prisma/client';
import { prisma } from '../../config/database';

type LeadHookHandler = (
  event: 'NEW_LEAD_CREATED' | 'LEAD_ASSIGNED' | 'LEAD_STATUS_CHANGED',
  organizationId: string,
  leadId: string
) => Promise<void>;

export class LeadService {
  private onLeadEventHook: LeadHookHandler | null = null;

  /**
   * Register automation engine callback once initialized (avoids circular dependencies).
   */
  registerEventHook(handler: LeadHookHandler) {
    this.onLeadEventHook = handler;
  }

  private async emitLeadEvent(
    event: 'NEW_LEAD_CREATED' | 'LEAD_ASSIGNED' | 'LEAD_STATUS_CHANGED',
    organizationId: string,
    leadId: string
  ) {
    if (this.onLeadEventHook) {
      await this.onLeadEventHook(event, organizationId, leadId).catch(() => {});
    }
  }

  async listLeads(
    organizationId: string,
    filters?: {
      websiteId?: string;
      status?: LeadStatus;
      assignedToMemberId?: string;
      unassignedOnly?: boolean;
      search?: string;
    }
  ) {
    const where: Record<string, unknown> = {
      organizationId,
      deletedAt: null,
      ...(filters?.websiteId ? { websiteId: filters.websiteId } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.assignedToMemberId ? { assignedToMemberId: filters.assignedToMemberId } : {}),
      ...(filters?.unassignedOnly ? { assignedToMemberId: null } : {}),
    };

    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { customerName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { productOrService: { contains: q, mode: 'insensitive' } },
      ];
    }

    return prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        website: { select: { id: true, name: true, domain: true } },
        assignedTo: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
        assignments: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            member: { include: { user: { select: { fullName: true } } } },
          },
        },
      },
    });
  }

  async getLeadDetails(organizationId: string, leadId: string) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId, deletedAt: null },
      include: {
        website: { select: { id: true, name: true, domain: true } },
        assignedTo: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
        assignments: {
          orderBy: { createdAt: 'desc' },
          include: { member: { include: { user: { select: { fullName: true, email: true } } } } },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { member: { include: { user: { select: { fullName: true } } } } },
        },
      },
    });
    if (!lead) {
      throw Object.assign(new Error('Lead not found in your organization.'), { statusCode: 404 });
    }
    return lead;
  }

  async getUnassignedAlerts(organizationId: string, websiteId?: string) {
    return prisma.lead.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(websiteId ? { websiteId } : {}),
        OR: [{ assignedToMemberId: null }, { followUpStatus: 'ESCALATED' }],
      },
      orderBy: { createdAt: 'asc' },
      take: 30,
    });
  }

  async createLead(
    organizationId: string,
    dto: {
      websiteId?: string;
      customerName: string;
      email?: string;
      phone?: string;
      location?: string;
      productOrService?: string;
      industryName?: string;
      category?: string;
      source?: string;
      preferredLanguage?: string;
      emailOptIn?: boolean;
      smsOptIn?: boolean;
      whatsappOptIn?: boolean;
      autoAssign?: boolean;
      metadataJson?: Record<string, unknown>;
    }
  ) {
    if (dto.websiteId) {
      const site = await prisma.website.findFirst({
        where: { id: dto.websiteId, organizationId },
        select: { id: true },
      });
      if (!site) {
        throw Object.assign(new Error('Website not found in your organization.'), { statusCode: 404 });
      }
    }

    const lead = await prisma.lead.create({
      data: {
        organizationId,
        websiteId: dto.websiteId || null,
        customerName: dto.customerName.trim(),
        email: dto.email?.trim() || null,
        phone: dto.phone?.trim() || null,
        location: dto.location?.trim() || null,
        productOrService: dto.productOrService?.trim() || null,
        industryName: dto.industryName?.trim() || null,
        category: dto.category?.trim() || null,
        source: dto.source || 'website',
        preferredLanguage: dto.preferredLanguage || 'English',
        emailOptIn: dto.emailOptIn ?? true,
        smsOptIn: dto.smsOptIn ?? true,
        whatsappOptIn: dto.whatsappOptIn ?? false,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        metadataJson: (dto.metadataJson || {}) as any,
      },
    });

    await prisma.leadActivity.create({
      data: {
        organizationId,
        leadId: lead.id,
        activityType: 'CREATED',
        summary: `Lead created for ${lead.customerName}${lead.productOrService ? ` (${lead.productOrService})` : ''}`,
      },
    });

    if (dto.autoAssign !== false) {
      await this.autoAssignLead(organizationId, lead.id).catch(() => null);
    }

    await this.emitLeadEvent('NEW_LEAD_CREATED', organizationId, lead.id);

    return this.getLeadDetails(organizationId, lead.id);
  }

  /**
   * Automatically assign a lead by evaluating active SMART rules first, then falling back to ROUND_ROBIN.
   */
  async autoAssignLead(organizationId: string, leadId: string): Promise<Lead | null> {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId, deletedAt: null },
    });
    if (!lead) return null;

    const rules = await prisma.leadAssignmentRule.findMany({
      where: { organizationId, isActive: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    // 1. Evaluate SMART / configured assignment rules
    for (const rule of rules) {
      const cond = (rule.conditionsJson as Record<string, unknown>) || {};
      const matchLocation =
        !cond.location ||
        (lead.location && lead.location.toLowerCase().includes(String(cond.location).toLowerCase()));
      const matchProduct =
        !cond.productOrService ||
        (lead.productOrService &&
          lead.productOrService.toLowerCase().includes(String(cond.productOrService).toLowerCase()));
      const matchIndustry =
        !cond.industry ||
        (lead.industryName &&
          lead.industryName.toLowerCase().includes(String(cond.industry).toLowerCase()));
      const matchCategory =
        !cond.category ||
        (lead.category && lead.category.toLowerCase().includes(String(cond.category).toLowerCase()));

      if (!matchLocation || !matchProduct || !matchIndustry || !matchCategory) {
        continue;
      }

      const candidateIds = Array.isArray(rule.targetMemberIds)
        ? (rule.targetMemberIds as string[])
        : [];
      if (candidateIds.length === 0) continue;

      const eligibleMembers = await prisma.organizationMember.findMany({
        where: {
          organizationId,
          id: { in: candidateIds },
          isActive: true,
        },
        include: {
          _count: {
            select: {
              assignedLeads: {
                where: { deletedAt: null, status: { notIn: [LeadStatus.CONVERTED, LeadStatus.LOST] } },
              },
            },
          },
        },
      });

      const underCapacity = eligibleMembers.filter((m) => {
        const langList = Array.isArray(m.languagesJson)
          ? (m.languagesJson as string[]).map((l) => l.toLowerCase())
          : [];
        const langMatch =
          !cond.matchLanguage ||
          langList.length === 0 ||
          langList.includes(lead.preferredLanguage.toLowerCase());
        return langMatch && m._count.assignedLeads < m.maxActiveLeads;
      });

      if (underCapacity.length > 0) {
        let chosen = underCapacity[0];
        if (rule.method === AssignmentMethod.ROUND_ROBIN) {
          const idx = rule.roundRobinCursor % underCapacity.length;
          chosen = underCapacity[idx];
          await prisma.leadAssignmentRule.update({
            where: { id: rule.id },
            data: { roundRobinCursor: rule.roundRobinCursor + 1 },
          });
        } else {
          // Pick lowest active workload member for SMART balancing
          underCapacity.sort((a, b) => a._count.assignedLeads - b._count.assignedLeads);
          chosen = underCapacity[0];
        }

        return this.assignLead(organizationId, lead.id, {
          memberId: chosen.id,
          method: rule.method,
          ruleId: rule.id,
          reason: `Auto-assigned via rule "${rule.name}"`,
        });
      }
    }

    // 2. Default Round-Robin among active Sales Executives / Managers if no explicit rule matched
    const salesMembers = await prisma.organizationMember.findMany({
      where: {
        organizationId,
        isActive: true,
        teamRole: { in: [TeamRole.SALES_EXECUTIVE, TeamRole.SALES_MANAGER] },
      },
      include: {
        _count: {
          select: {
            assignedLeads: {
              where: { deletedAt: null, status: { notIn: [LeadStatus.CONVERTED, LeadStatus.LOST] } },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const available = salesMembers
      .filter((m) => m._count.assignedLeads < m.maxActiveLeads)
      .sort((a, b) => a._count.assignedLeads - b._count.assignedLeads);

    if (available.length > 0) {
      return this.assignLead(organizationId, lead.id, {
        memberId: available[0].id,
        method: AssignmentMethod.ROUND_ROBIN,
        reason: 'Auto-assigned via Round-Robin workload balance',
      });
    }

    return null;
  }

  async assignLead(
    organizationId: string,
    leadId: string,
    options: {
      memberId?: string;
      method: AssignmentMethod;
      assignedByUserId?: string;
      ruleId?: string;
      reason?: string;
    }
  ): Promise<Lead | null> {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId, deletedAt: null },
    });
    if (!lead) {
      throw Object.assign(new Error('Lead not found in your organization.'), { statusCode: 404 });
    }

    if (options.method !== AssignmentMethod.MANUAL && !options.memberId) {
      return this.autoAssignLead(organizationId, leadId);
    }

    if (!options.memberId) {
      throw Object.assign(new Error('memberId is required for Manual lead assignment.'), { statusCode: 400 });
    }

    const member = await prisma.organizationMember.findFirst({
      where: { id: options.memberId, organizationId, isActive: true },
      include: { user: { select: { fullName: true } } },
    });
    if (!member) {
      throw Object.assign(new Error('Selected team member is inactive or not in your organization.'), {
        statusCode: 404,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const l = await tx.lead.update({
        where: { id: lead.id },
        data: {
          assignedToMemberId: member.id,
          assignedAt: new Date(),
        },
      });

      await tx.leadAssignment.create({
        data: {
          organizationId,
          leadId: lead.id,
          memberId: member.id,
          method: options.method,
          assignedByUserId: options.assignedByUserId || null,
          ruleId: options.ruleId || null,
          reason: options.reason || `Assigned (${options.method}) to ${member.user.fullName}`,
        },
      });

      await tx.leadActivity.create({
        data: {
          organizationId,
          leadId: lead.id,
          memberId: member.id,
          activityType: 'ASSIGNED',
          summary: `Lead assigned to ${member.user.fullName} via ${options.method}`,
        },
      });

      return l;
    });

    await this.emitLeadEvent('LEAD_ASSIGNED', organizationId, lead.id);
    return updated;
  }

  async updateLeadStatus(
    organizationId: string,
    leadId: string,
    dto: { status?: LeadStatus; followUpStatus?: string; memberId?: string }
  ) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId, deletedAt: null },
    });
    if (!lead) {
      throw Object.assign(new Error('Lead not found in your organization.'), { statusCode: 404 });
    }

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.followUpStatus ? { followUpStatus: dto.followUpStatus } : {}),
        ...(dto.status === LeadStatus.CONTACTED || dto.followUpStatus === 'CONTACTED'
          ? { lastContactedAt: new Date() }
          : {}),
      },
    });

    await prisma.leadActivity.create({
      data: {
        organizationId,
        leadId: lead.id,
        memberId: dto.memberId || lead.assignedToMemberId || null,
        activityType: 'STATUS_CHANGED',
        summary: `Lead status updated to ${dto.status || lead.status} (Follow-up: ${dto.followUpStatus || lead.followUpStatus})`,
      },
    });

    await this.emitLeadEvent('LEAD_STATUS_CHANGED', organizationId, lead.id);
    return updated;
  }

  async listAssignmentRules(organizationId: string) {
    return prisma.leadAssignmentRule.findMany({
      where: { organizationId },
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createAssignmentRule(
    organizationId: string,
    dto: {
      name: string;
      method: AssignmentMethod;
      priority: number;
      conditionsJson: Record<string, unknown>;
      targetMemberIds: string[];
      isActive?: boolean;
    }
  ) {
    return prisma.leadAssignmentRule.create({
      data: {
        organizationId,
        name: dto.name,
        method: dto.method,
        priority: dto.priority,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        conditionsJson: dto.conditionsJson as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        targetMemberIds: dto.targetMemberIds as any,
        isActive: dto.isActive ?? true,
      },
    });
  }
}

export const leadService = new LeadService();
