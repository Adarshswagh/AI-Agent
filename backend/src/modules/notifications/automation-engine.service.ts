import { AutomationTriggerType, CommunicationChannel, LeadStatus, Role } from '@prisma/client';
import { prisma } from '../../config/database';
import { leadService } from './lead.service';
import { notificationDispatchService } from './notification-dispatch.service';
import { enqueueAutomationRun } from '../../queues/automation.queue';

export interface AutomationNode {
  id: string;
  type: 'TRIGGER' | 'CONDITION' | 'DELAY' | 'ACTION';
  label?: string;
  config: Record<string, unknown>;
}

export class AutomationEngineService {
  async listAutomations(organizationId: string, websiteId?: string) {
    return prisma.notificationAutomation.findMany({
      where: {
        organizationId,
        ...(websiteId ? { OR: [{ websiteId }, { websiteId: null }] } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { runs: true, logs: true } },
      },
    });
  }

  async createAutomation(
    organizationId: string,
    dto: {
      websiteId?: string;
      name: string;
      description?: string;
      triggerType: AutomationTriggerType;
      conditionsJson?: Record<string, unknown>;
      nodesJson: Record<string, unknown>[];
      edgesJson: Record<string, unknown>[];
      isActive?: boolean;
    }
  ) {
    return prisma.notificationAutomation.create({
      data: {
        organizationId,
        websiteId: dto.websiteId || null,
        name: dto.name,
        description: dto.description || null,
        triggerType: dto.triggerType,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        conditionsJson: (dto.conditionsJson || {}) as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        nodesJson: dto.nodesJson as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        edgesJson: dto.edgesJson as any,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateAutomation(
    organizationId: string,
    automationId: string,
    dto: Partial<{
      name: string;
      description: string;
      triggerType: AutomationTriggerType;
      conditionsJson: Record<string, unknown>;
      nodesJson: Record<string, unknown>[];
      edgesJson: Record<string, unknown>[];
      isActive: boolean;
    }>
  ) {
    const existing = await prisma.notificationAutomation.findFirst({
      where: { id: automationId, organizationId },
      select: { id: true },
    });
    if (!existing) {
      throw Object.assign(new Error('Automation not found in your organization.'), { statusCode: 404 });
    }
    return prisma.notificationAutomation.update({
      where: { id: existing.id },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: dto as any,
    });
  }

  async duplicateAutomation(organizationId: string, automationId: string) {
    const existing = await prisma.notificationAutomation.findFirst({
      where: { id: automationId, organizationId },
    });
    if (!existing) {
      throw Object.assign(new Error('Automation not found in your organization.'), { statusCode: 404 });
    }
    return prisma.notificationAutomation.create({
      data: {
        organizationId,
        websiteId: existing.websiteId,
        name: `${existing.name} (Copy)`,
        description: existing.description,
        triggerType: existing.triggerType,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        conditionsJson: existing.conditionsJson as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        nodesJson: existing.nodesJson as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        edgesJson: existing.edgesJson as any,
        isActive: false,
      },
    });
  }

  async deleteAutomation(organizationId: string, automationId: string) {
    const existing = await prisma.notificationAutomation.findFirst({
      where: { id: automationId, organizationId },
      select: { id: true },
    });
    if (!existing) {
      throw Object.assign(new Error('Automation not found in your organization.'), { statusCode: 404 });
    }
    await prisma.notificationAutomation.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  async listRuns(organizationId: string, automationId?: string, websiteId?: string) {
    return prisma.notificationAutomationRun.findMany({
      where: {
        organizationId,
        ...(automationId ? { automationId } : {}),
        ...(websiteId ? { automation: { OR: [{ websiteId }, { websiteId: null }] } } : {}),
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
      include: {
        automation: { select: { name: true, triggerType: true } },
      },
    });
  }

  /**
   * Fire matching active automations for a business event with idempotent duplicate protection.
   */
  async fireTrigger(
    triggerType: AutomationTriggerType,
    organizationId: string,
    leadId?: string,
    dedupSeed?: string
  ) {
    const automations = await prisma.notificationAutomation.findMany({
      where: { organizationId, triggerType, isActive: true },
    });

    for (const auto of automations) {
      const idempotencyKey = `${auto.id}:${triggerType}:${leadId || 'global'}:${dedupSeed || Math.floor(Date.now() / 60000)}`;
      const exists = await prisma.notificationAutomationRun.findUnique({ where: { idempotencyKey } });
      if (exists) continue;

      const run = await prisma.notificationAutomationRun.create({
        data: {
          automationId: auto.id,
          organizationId,
          leadId: leadId || null,
          idempotencyKey,
          status: 'RUNNING',
          traceJson: [],
        },
      });

      await enqueueAutomationRun({
        runId: run.id,
        automationId: auto.id,
        organizationId,
        leadId,
        startStepIndex: 0,
      });
    }
  }

  /**
   * Execute workflow nodes sequentially supporting CONDITION, DELAY, SEND actions, ASSIGN_LEAD, and ESCALATE_TO_MANAGER.
   */
  async executeRunFromStep(params: {
    runId: string;
    automationId: string;
    organizationId: string;
    leadId?: string;
    startStepIndex: number;
  }) {
    const [auto, run, org] = await Promise.all([
      prisma.notificationAutomation.findUnique({ where: { id: params.automationId } }),
      prisma.notificationAutomationRun.findUnique({ where: { id: params.runId } }),
      prisma.organization.findUnique({ where: { id: params.organizationId }, select: { name: true } }),
    ]);

    if (!auto || !run || !auto.isActive) return;

    const nodes = (Array.isArray(auto.nodesJson) ? auto.nodesJson : []) as unknown as AutomationNode[];
    const trace = Array.isArray(run.traceJson) ? ([...run.traceJson] as Record<string, unknown>[]) : [];

    let lead = params.leadId
      ? await prisma.lead.findFirst({
          where: { id: params.leadId, organizationId: params.organizationId },
          include: {
            assignedTo: { include: { user: true } },
            website: true,
          },
        })
      : null;

    const owner = await prisma.organizationMember.findFirst({
      where: { organizationId: params.organizationId, role: Role.OWNER, isActive: true },
      include: { user: true },
    });

    for (let idx = params.startStepIndex; idx < nodes.length; idx++) {
      const node = nodes[idx];
      const cfg = node.config || {};

      try {
        if (node.type === 'TRIGGER') {
          trace.push({ nodeId: node.id, type: 'TRIGGER', status: 'OK', at: new Date().toISOString() });
          continue;
        }

        if (node.type === 'DELAY') {
          const delayMinutes = Number(cfg.delayMinutes || 0);
          const delayMs = delayMinutes > 0 ? delayMinutes * 60 * 1000 : Number(cfg.delayMs || 0);
          if (delayMs > 0) {
            trace.push({
              nodeId: node.id,
              type: 'DELAY',
              status: 'PAUSED_FOR_DELAY',
              delayMs,
              at: new Date().toISOString(),
            });
            await prisma.notificationAutomationRun.update({
              where: { id: run.id },
              data: {
                status: 'WAITING_DELAY',
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                traceJson: trace as any,
              },
            });
            await enqueueAutomationRun(
              { ...params, startStepIndex: idx + 1 },
              delayMs
            );
            return;
          }
        }

        if (node.type === 'CONDITION') {
          // Reload fresh lead state after any delay
          if (params.leadId) {
            lead = await prisma.lead.findFirst({
              where: { id: params.leadId, organizationId: params.organizationId },
              include: { assignedTo: { include: { user: true } }, website: true },
            });
          }

          let passed = true;
          if (lead) {
            if (cfg.onlyIfNotContacted && lead.followUpStatus === 'CONTACTED') passed = false;
            if (cfg.requiredStatus && lead.status !== cfg.requiredStatus) passed = false;
            if (cfg.industry && lead.industryName !== cfg.industry) passed = false;
            if (cfg.source && lead.source !== cfg.source) passed = false;
          }

          trace.push({ nodeId: node.id, type: 'CONDITION', passed, at: new Date().toISOString() });
          if (!passed) {
            await prisma.notificationAutomationRun.update({
              where: { id: run.id },
              data: {
                status: 'COMPLETED',
                completedAt: new Date(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                traceJson: trace as any,
              },
            });
            return;
          }
        }

        if (node.type === 'ACTION') {
          const actionKind = String(cfg.actionType || 'SEND_EMAIL');
          const vars: Record<string, string> = {
            business_name: lead?.website?.businessName || org?.name || 'WebPilot Business',
            business_owner: owner?.user.fullName || 'Business Owner',
            customer_name: lead?.customerName || 'Customer',
            customer_email: lead?.email || '',
            customer_phone: lead?.phone || '',
            lead_id: lead?.id.slice(0, 8) || '',
            lead_status: lead?.status || 'NEW',
            assigned_to: lead?.assignedTo?.user.fullName || 'Team Member',
            product_name: lead?.productOrService || 'Our Service',
            service_name: lead?.productOrService || 'Consultation',
          };

          if (actionKind === 'ASSIGN_LEAD' && lead) {
            await leadService.autoAssignLead(params.organizationId, lead.id);
          } else if (actionKind === 'ESCALATE_TO_MANAGER' && lead) {
            await prisma.lead.update({
              where: { id: lead.id },
              data: { followUpStatus: 'ESCALATED' },
            });
            await prisma.leadActivity.create({
              data: {
                organizationId: params.organizationId,
                leadId: lead.id,
                activityType: 'ESCALATED',
                summary: 'Lead escalated to Manager/Owner due to pending follow-up.',
              },
            });
            const manager = await prisma.organizationMember.findFirst({
              where: {
                organizationId: params.organizationId,
                teamRole: { in: ['SALES_MANAGER', 'BUSINESS_OWNER', 'ADMIN'] },
                isActive: true,
              },
              include: { user: true },
            });
            if (manager?.user.email) {
              await notificationDispatchService
                .queueNotification(params.organizationId, {
                  leadId: lead.id,
                  automationId: auto.id,
                  channel: CommunicationChannel.EMAIL,
                  recipient: manager.user.email,
                  subject: `Escalation Alert: Lead ${lead.customerName} requires follow-up`,
                  body: `Lead ${lead.customerName} (${lead.phone || lead.email}) has not been contacted yet. Assigned executive: ${vars.assigned_to}.`,
                  variables: vars,
                  idempotencyKey: `${run.id}:${node.id}:escalate`,
                })
                .catch(() => {});
            }
          } else if (
            actionKind === 'SEND_EMAIL' ||
            actionKind === 'SEND_SMS' ||
            actionKind === 'SEND_WHATSAPP' ||
            actionKind === 'SEND_PUSH'
          ) {
            const channel = actionKind.replace('SEND_', '') as CommunicationChannel;
            const targetRole = String(cfg.recipientTarget || 'CUSTOMER'); // CUSTOMER | ASSIGNED_MEMBER | OWNER

            let recipient = String(cfg.recipient || '');
            if (!recipient) {
              if (targetRole === 'ASSIGNED_MEMBER' && lead?.assignedTo) {
                recipient =
                  channel === 'EMAIL'
                    ? lead.assignedTo.user.email
                    : lead.assignedTo.phoneNumber || '';
              } else if (targetRole === 'OWNER' && owner) {
                recipient = channel === 'EMAIL' ? owner.user.email : owner.phoneNumber || '';
              } else if (lead) {
                recipient = channel === 'EMAIL' ? lead.email || '' : lead.phone || '';
              }
            }

            if (channel === 'PUSH' && (owner || lead?.assignedTo)) {
              const targetUserId = targetRole === 'ASSIGNED_MEMBER' && lead?.assignedTo ? lead.assignedTo.userId : owner?.userId;
              if (targetUserId) {
                const device = await prisma.pushDeviceSubscription.findFirst({
                  where: { organizationId: params.organizationId, userId: targetUserId, isActive: true },
                });
                if (device) recipient = device.deviceToken;
              }
            }

            if (recipient) {
              await notificationDispatchService
                .queueNotification(params.organizationId, {
                  websiteId: lead?.websiteId || auto.websiteId || undefined,
                  leadId: lead?.id,
                  templateId: cfg.templateId ? String(cfg.templateId) : undefined,
                  automationId: auto.id,
                  channel,
                  recipient,
                  subject: cfg.subject ? String(cfg.subject) : `${vars.business_name} Notification`,
                  body: cfg.message ? String(cfg.message) : `Update regarding lead ${vars.customer_name}`,
                  variables: vars,
                  idempotencyKey: `${run.id}:${node.id}:${channel}`,
                })
                .catch(() => {});
            }
          }

          trace.push({ nodeId: node.id, type: 'ACTION', actionKind, status: 'EXECUTED', at: new Date().toISOString() });
        }
      } catch (err) {
        trace.push({
          nodeId: node.id,
          type: node.type,
          status: 'FAILED',
          error: (err as Error).message,
          at: new Date().toISOString(),
        });
      }
    }

    await prisma.notificationAutomationRun.update({
      where: { id: run.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        traceJson: trace as any,
      },
    });
  }
}

export const automationEngineService = new AutomationEngineService();

// Wire up automatic Lead & WhatsApp reply triggers cleanly
leadService.registerEventHook(async (event, organizationId, leadId) => {
  await automationEngineService.fireTrigger(event as AutomationTriggerType, organizationId, leadId);
});

notificationDispatchService.registerCustomerReplyHook(async (organizationId, leadId) => {
  await automationEngineService.fireTrigger(
    AutomationTriggerType.CUSTOMER_REPLY_RECEIVED,
    organizationId,
    leadId
  );
});
