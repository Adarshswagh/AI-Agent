import { Request, Response, NextFunction } from 'express';
import {
  AssignmentMethod,
  AutomationTriggerType,
  CommunicationChannel,
  IntegrationModel,
  LeadStatus,
  NotificationDeliveryStatus,
  TeamRole,
} from '@prisma/client';
import { env } from '../../config/env';
import { communicationSettingsService } from './communication-settings.service';
import { teamManagementService } from './team-management.service';
import { leadService } from './lead.service';
import { templateService } from './template.service';
import { notificationDispatchService } from './notification-dispatch.service';
import { automationEngineService } from './automation-engine.service';
import { preferencesAndAnalyticsService } from './preferences-analytics.service';
import {
  saveIntegrationSchema,
  createTeamMemberSchema,
  updateTeamMemberSchema,
  createLeadSchema,
  assignLeadSchema,
  createAssignmentRuleSchema,
  createTemplateSchema,
  aiGenerateTemplateSchema,
  sendNotificationSchema,
  pushSubscribeSchema,
  createAutomationSchema,
  updatePreferenceSchema,
} from './notification.validation';

export class NotificationController {
  // ---- 1. Communication Settings (Model A / Model B) ----
  async getIntegrations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await communicationSettingsService.getIntegrations(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async saveIntegration(req: Request, res: Response, next: NextFunction) {
    try {
      const body = saveIntegrationSchema.parse(req.body);
      const data = await communicationSettingsService.upsertIntegration(req.tenant!.id, {
        ...body,
        channel: body.channel as CommunicationChannel,
        integrationModel: body.integrationModel as IntegrationModel,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async testIntegration(req: Request, res: Response, next: NextFunction) {
    try {
      const channel = String(req.params.channel).toUpperCase() as CommunicationChannel;
      const data = await communicationSettingsService.testConnection(req.tenant!.id, channel);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async syncWhatsAppTemplates(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await communicationSettingsService.syncWhatsAppTemplates(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 2. Team Management & Roles ----
  async listTeamMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await teamManagementService.listMembers(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async addTeamMember(req: Request, res: Response, next: NextFunction) {
    try {
      const body = createTeamMemberSchema.parse(req.body);
      const data = await teamManagementService.addTeamMember(req.tenant!.id, {
        ...body,
        teamRole: body.teamRole as TeamRole,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateTeamMember(req: Request, res: Response, next: NextFunction) {
    try {
      const body = updateTeamMemberSchema.parse(req.body);
      const data = await teamManagementService.updateTeamMember(
        req.tenant!.id,
        String(req.params.id),
        {
          ...body,
          teamRole: body.teamRole as TeamRole | undefined,
        }
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getTeamActivity(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await teamManagementService.getTeamActivity(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 3. Leads & Assignment Engine ----
  async listLeads(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await leadService.listLeads(req.tenant!.id, {
        websiteId: (req.query.websiteId as string) || undefined,
        status: (req.query.status as LeadStatus) || undefined,
        assignedToMemberId: (req.query.assignedToMemberId as string) || undefined,
        unassignedOnly: req.query.unassignedOnly === 'true',
        search: (req.query.search as string) || undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getLeadDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await leadService.getLeadDetails(req.tenant!.id, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getUnassignedAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await leadService.getUnassignedAlerts(
        req.tenant!.id,
        (req.query.websiteId as string) || undefined
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async createLead(req: Request, res: Response, next: NextFunction) {
    try {
      const body = createLeadSchema.parse(req.body);
      const data = await leadService.createLead(req.tenant!.id, body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async assignLead(req: Request, res: Response, next: NextFunction) {
    try {
      const body = assignLeadSchema.parse(req.body);
      const data = await leadService.assignLead(req.tenant!.id, String(req.params.id), {
        memberId: body.memberId,
        method: body.method as AssignmentMethod,
        assignedByUserId: req.user!.id,
        reason: body.reason,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateLeadStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await leadService.updateLeadStatus(req.tenant!.id, String(req.params.id), {
        status: req.body.status as LeadStatus | undefined,
        followUpStatus: req.body.followUpStatus as string | undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listAssignmentRules(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await leadService.listAssignmentRules(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async createAssignmentRule(req: Request, res: Response, next: NextFunction) {
    try {
      const body = createAssignmentRuleSchema.parse(req.body);
      const data = await leadService.createAssignmentRule(req.tenant!.id, {
        ...body,
        method: body.method as AssignmentMethod,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 4 & 5. Templates & AI Generator ----
  async listTemplates(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await templateService.listTemplates(req.tenant!.id, {
        channel: (req.query.channel as CommunicationChannel) || undefined,
        category: (req.query.category as string) || undefined,
        activeOnly: req.query.activeOnly === 'true',
        websiteId: (req.query.websiteId as string) || undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async createTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const body = createTemplateSchema.parse(req.body);
      const data = await templateService.createTemplate(req.tenant!.id, {
        ...body,
        channel: body.channel as CommunicationChannel,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await templateService.updateTemplate(req.tenant!.id, String(req.params.id), req.body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async duplicateTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await templateService.duplicateTemplate(req.tenant!.id, String(req.params.id));
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await templateService.deleteTemplate(req.tenant!.id, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async previewTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await templateService.previewTemplate(
        req.tenant!.id,
        String(req.params.id),
        req.body?.variables
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async generateAITemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const body = aiGenerateTemplateSchema.parse(req.body);
      const data = await templateService.generateWithAI(req.tenant!.id, {
        ...body,
        channel: body.channel as CommunicationChannel,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async approveTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const decision = req.body.decision === 'REJECTED' ? 'REJECTED' : 'APPROVED';
      const data = await templateService.approveTemplate(req.tenant!.id, String(req.params.id), decision);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 6-9. Dispatch, WhatsApp Conversations & Push Devices ----
  async sendNotification(req: Request, res: Response, next: NextFunction) {
    try {
      const body = sendNotificationSchema.parse(req.body);
      const data = await notificationDispatchService.queueNotification(req.tenant!.id, {
        ...body,
        channel: body.channel as CommunicationChannel,
      });
      res.status(202).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listWhatsAppConversations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationDispatchService.listWhatsAppConversations(req.tenant!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async subscribePush(req: Request, res: Response, next: NextFunction) {
    try {
      const body = pushSubscribeSchema.parse(req.body);
      const data = await notificationDispatchService.subscribePushDevice(req.tenant!.id, req.user!.id, {
        ...body,
        userAgent: req.headers['user-agent'],
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async unsubscribePush(req: Request, res: Response, next: NextFunction) {
    try {
      const deviceToken = String(req.body.deviceToken || req.query.deviceToken || '');
      const data = await notificationDispatchService.unsubscribePushDevice(req.user!.id, deviceToken);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listPushDevices(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await notificationDispatchService.listUserPushDevices(req.tenant!.id, req.user!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 10. Automations ----
  async listAutomations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await automationEngineService.listAutomations(
        req.tenant!.id,
        (req.query.websiteId as string) || undefined
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async createAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const body = createAutomationSchema.parse(req.body);
      const data = await automationEngineService.createAutomation(req.tenant!.id, {
        ...body,
        triggerType: body.triggerType as AutomationTriggerType,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await automationEngineService.updateAutomation(
        req.tenant!.id,
        String(req.params.id),
        req.body
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async duplicateAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await automationEngineService.duplicateAutomation(req.tenant!.id, String(req.params.id));
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async deleteAutomation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await automationEngineService.deleteAutomation(req.tenant!.id, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listAutomationRuns(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await automationEngineService.listRuns(
        req.tenant!.id,
        (req.query.automationId as string) || undefined,
        (req.query.websiteId as string) || undefined
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- 11 & 12. Preferences, Logs & Analytics ----
  async getPreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await preferencesAndAnalyticsService.getPreferences(req.tenant!.id, req.user!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updatePreference(req: Request, res: Response, next: NextFunction) {
    try {
      const body = updatePreferenceSchema.parse(req.body);
      const data = await preferencesAndAnalyticsService.updatePreference(req.tenant!.id, req.user!.id, body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await preferencesAndAnalyticsService.listLogs(req.tenant!.id, {
        channel: (req.query.channel as CommunicationChannel) || undefined,
        status: (req.query.status as NotificationDeliveryStatus) || undefined,
        websiteId: (req.query.websiteId as string) || undefined,
        leadId: (req.query.leadId as string) || undefined,
        automationId: (req.query.automationId as string) || undefined,
        startDate: (req.query.startDate as string) || undefined,
        endDate: (req.query.endDate as string) || undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const days = req.query.days ? Number(req.query.days) : 30;
      const websiteId = (req.query.websiteId as string) || undefined;
      const data = await preferencesAndAnalyticsService.getAnalytics(req.tenant!.id, days, websiteId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  // ---- Webhooks (Meta WhatsApp, Email, SMS) ----
  verifyWhatsAppWebhook(req: Request, res: Response) {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === env.WHATSAPP_VERIFY_TOKEN) {
      res.status(200).send(String(challenge || ''));
      return;
    }
    res.sendStatus(403);
  }

  async receiveWhatsAppWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawBody = (req as any).rawBody as Buffer | undefined;
      const signature = req.headers['x-hub-signature-256'] as string | undefined;
      const data = await notificationDispatchService.processWhatsAppWebhook(rawBody, signature, req.body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async receiveDeliveryWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const channel = String(req.params.channel || 'EMAIL').toUpperCase() as CommunicationChannel;
      const data = await notificationDispatchService.processDeliveryCallback(channel, req.body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const notificationController = new NotificationController();
