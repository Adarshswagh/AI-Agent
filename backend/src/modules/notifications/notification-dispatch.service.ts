import { CommunicationChannel, IntegrationModel, NotificationDeliveryStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { verifyHmacSha256Signature } from '../../utils/crypto.utils';
import { communicationSettingsService } from './communication-settings.service';
import { templateService } from './template.service';
import {
  dispatchEmailViaProvider,
  dispatchPushViaFcm,
  dispatchSmsViaProvider,
  dispatchWhatsAppViaMeta,
} from './providers/channel-dispatchers';
import { enqueueChannelNotification, NOTIFICATION_QUEUE_NAMES } from '../../queues/notification.queue';

type CustomerReplyHook = (organizationId: string, leadId: string) => Promise<void>;

export class NotificationDispatchService {
  private customerReplyHook: CustomerReplyHook | null = null;

  registerCustomerReplyHook(hook: CustomerReplyHook) {
    this.customerReplyHook = hook;
  }

  /**
   * Queue a notification non-blocking after validating template, consent & idempotency.
   * Sets initial status to QUEUED — never prematurely marks DELIVERED!
   */
  async queueNotification(
    organizationId: string,
    dto: {
      websiteId?: string;
      leadId?: string;
      templateId?: string;
      automationId?: string;
      channel: CommunicationChannel;
      recipient: string;
      subject?: string;
      body?: string;
      variables?: Record<string, unknown>;
      idempotencyKey?: string;
    }
  ) {
    if (dto.idempotencyKey) {
      const dup = await prisma.notificationLog.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (dup) {
        return { duplicate: true, log: dup };
      }
    }

    // Opt-in enforcement if tied to a lead
    let leadRecord = null;
    if (dto.leadId) {
      leadRecord = await prisma.lead.findFirst({
        where: { id: dto.leadId, organizationId },
      });
      if (leadRecord) {
        if (dto.channel === CommunicationChannel.WHATSAPP && !leadRecord.whatsappOptIn) {
          throw Object.assign(new Error('Customer has not opted in for WhatsApp notifications.'), {
            statusCode: 400,
          });
        }
        if (dto.channel === CommunicationChannel.SMS && !leadRecord.smsOptIn) {
          throw Object.assign(new Error('Customer has opted out of SMS notifications.'), {
            statusCode: 400,
          });
        }
        if (dto.channel === CommunicationChannel.EMAIL && !leadRecord.emailOptIn) {
          throw Object.assign(new Error('Customer has opted out of Email notifications.'), {
            statusCode: 400,
          });
        }
      }
    }

    let subject = dto.subject || '';
    let renderedBody = dto.body || '';
    let templateRecord = null;

    if (dto.templateId) {
      templateRecord = await prisma.notificationTemplate.findFirst({
        where: { id: dto.templateId, organizationId },
      });
      if (!templateRecord) {
        throw Object.assign(new Error('Notification template not found.'), { statusCode: 404 });
      }
      if (!templateRecord.isActive) {
        throw Object.assign(new Error('Selected template is inactive or awaiting approval.'), {
          statusCode: 400,
        });
      }

      const vars = dto.variables || {};
      const escapeHtml = dto.channel === CommunicationChannel.EMAIL;
      subject = templateRecord.subject
        ? templateService.renderTemplateText(templateRecord.subject, vars, false)
        : subject;
      renderedBody = templateService.renderTemplateText(templateRecord.body, vars, escapeHtml);
    } else if (dto.variables && renderedBody) {
      renderedBody = templateService.renderTemplateText(
        renderedBody,
        dto.variables,
        dto.channel === CommunicationChannel.EMAIL
      );
      if (subject) subject = templateService.renderTemplateText(subject, dto.variables, false);
    }

    if (!renderedBody.trim()) {
      throw Object.assign(new Error('Message body or valid templateId is required.'), { statusCode: 400 });
    }

    const integration = await prisma.businessIntegration.findUnique({
      where: { organizationId_channel: { organizationId, channel: dto.channel } },
      select: { providerName: true, integrationModel: true },
    });

    const log = await prisma.notificationLog.create({
      data: {
        organizationId,
        websiteId: dto.websiteId || null,
        leadId: dto.leadId || null,
        templateId: dto.templateId || null,
        automationId: dto.automationId || null,
        idempotencyKey: dto.idempotencyKey || null,
        channel: dto.channel,
        provider: integration?.providerName || 'UNCONFIGURED',
        integrationModel: integration?.integrationModel || IntegrationModel.OWN,
        recipient: dto.recipient,
        subject: subject || null,
        renderedBody,
        status: NotificationDeliveryStatus.QUEUED,
      },
    });

    const jobRecord = await prisma.notificationJob.create({
      data: {
        organizationId,
        logId: log.id,
        queueName: NOTIFICATION_QUEUE_NAMES[dto.channel],
        bullJobId: log.id,
        jobType: `SEND_${dto.channel}`,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payloadJson: {
          templateId: dto.templateId || null,
          metaTemplateName: templateRecord?.metaTemplateName || null,
          metaLanguageCode: templateRecord?.metaLanguageCode || null,
          dltTemplateId: templateRecord?.dltTemplateId || null,
          variables: dto.variables || {},
        } as any,
        status: 'QUEUED',
      },
    });

    await enqueueChannelNotification(dto.channel, {
      logId: log.id,
      jobRecordId: jobRecord.id,
    });

    return { duplicate: false, log };
  }

  /**
   * Worker execution: actually transmit through configured provider & mark SENT (NOT DELIVERED until confirmed).
   */
  async processNotificationDelivery(logId: string) {
    const log = await prisma.notificationLog.findUnique({ where: { id: logId } });
    if (!log) return;

    const job = await prisma.notificationJob.findFirst({
      where: { logId: log.id },
      orderBy: { createdAt: 'desc' },
    });
    const meta = (job?.payloadJson as Record<string, unknown>) || {};

    const runtime = await communicationSettingsService.resolveRuntimeCredentials(
      log.organizationId,
      log.channel
    );

    let dispatchRes: { providerMessageId: string; provider: string };

    if (log.channel === CommunicationChannel.EMAIL) {
      dispatchRes = await dispatchEmailViaProvider(runtime, {
        to: log.recipient,
        subject: log.subject || 'Notification',
        htmlBody: `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;">${log.renderedBody.replace(/\n/g, '<br/>')}</div>`,
        textBody: log.renderedBody.replace(/<[^>]+>/g, ''),
      });
    } else if (log.channel === CommunicationChannel.SMS) {
      dispatchRes = await dispatchSmsViaProvider(runtime, {
        to: log.recipient,
        body: log.renderedBody,
        dltTemplateId: meta.dltTemplateId ? String(meta.dltTemplateId) : null,
      });
    } else if (log.channel === CommunicationChannel.WHATSAPP) {
      const cleanPhone = log.recipient.replace(/[^\d]/g, '');
      const conv = await prisma.whatsAppConversation.findUnique({
        where: { organizationId_customerPhone: { organizationId: log.organizationId, customerPhone: cleanPhone } },
      });
      const within24h = Boolean(
        conv?.lastCustomerMessageAt &&
          Date.now() - new Date(conv.lastCustomerMessageAt).getTime() <= 24 * 60 * 60 * 1000
      );

      dispatchRes = await dispatchWhatsAppViaMeta(runtime, {
        toPhone: cleanPhone,
        templateName: meta.metaTemplateName ? String(meta.metaTemplateName) : null,
        languageCode: meta.metaLanguageCode ? String(meta.metaLanguageCode) : 'en_US',
        textBody: log.renderedBody,
        isWithin24hWindow: within24h,
      });

      // Record outbound message in WhatsApp Conversation
      const activeConv =
        conv ||
        (await prisma.whatsAppConversation.create({
          data: {
            organizationId: log.organizationId,
            websiteId: log.websiteId,
            leadId: log.leadId,
            customerPhone: cleanPhone,
          },
        }));

      await prisma.whatsAppMessage.create({
        data: {
          conversationId: activeConv.id,
          organizationId: log.organizationId,
          direction: 'OUTBOUND',
          messageType: meta.metaTemplateName ? 'template' : 'text',
          templateName: meta.metaTemplateName ? String(meta.metaTemplateName) : null,
          content: log.renderedBody,
          metaMessageId: dispatchRes.providerMessageId,
          deliveryStatus: NotificationDeliveryStatus.SENT,
        },
      });
    } else {
      dispatchRes = await dispatchPushViaFcm(runtime, {
        deviceToken: log.recipient,
        title: log.subject || 'WebPilot Alert',
        body: log.renderedBody,
      });
    }

    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        provider: dispatchRes.provider,
        providerMessageId: dispatchRes.providerMessageId,
        status: NotificationDeliveryStatus.SENT,
        sentAt: new Date(),
        errorMessage: null,
      },
    });
  }

  /**
   * Process incoming Meta WhatsApp Cloud API messages & delivery status webhooks.
   */
  async processWhatsAppWebhook(
    rawBody: Buffer | string | undefined,
    signatureHeader: string | undefined,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    payload: any
  ) {
    if (env.WHATSAPP_APP_SECRET) {
      const valid = verifyHmacSha256Signature(rawBody || JSON.stringify(payload), signatureHeader, env.WHATSAPP_APP_SECRET);
      if (!valid) {
        throw Object.assign(new Error('Invalid WhatsApp webhook signature.'), { statusCode: 403 });
      }
    }

    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    let processedStatuses = 0;
    let processedMessages = 0;

    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const val = change?.value || {};
        const phoneNumberId = val?.metadata?.phone_number_id;

        // 1. Delivery Status Webhooks (sent / delivered / read / failed)
        const statuses = Array.isArray(val?.statuses) ? val.statuses : [];
        for (const st of statuses) {
          const wamid = st.id;
          const rawStatus = String(st.status || '').toUpperCase();
          const mappedStatus =
            rawStatus === 'DELIVERED'
              ? NotificationDeliveryStatus.DELIVERED
              : rawStatus === 'READ'
                ? NotificationDeliveryStatus.READ
                : rawStatus === 'FAILED'
                  ? NotificationDeliveryStatus.FAILED
                  : NotificationDeliveryStatus.SENT;

          if (wamid) {
            await prisma.whatsAppMessage.updateMany({
              where: { metaMessageId: wamid },
              data: { deliveryStatus: mappedStatus },
            });
            await prisma.notificationLog.updateMany({
              where: { providerMessageId: wamid },
              data: {
                status: mappedStatus,
                ...(mappedStatus === NotificationDeliveryStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
                ...(mappedStatus === NotificationDeliveryStatus.READ ? { readAt: new Date() } : {}),
                ...(mappedStatus === NotificationDeliveryStatus.FAILED
                  ? { failedAt: new Date(), errorMessage: st.errors?.[0]?.title || 'Meta delivery failure' }
                  : {}),
              },
            });
            processedStatuses += 1;
          }
        }

        // 2. Incoming Customer Replies
        const messages = Array.isArray(val?.messages) ? val.messages : [];
        if (messages.length > 0 && phoneNumberId) {
          const integration = await prisma.businessIntegration.findFirst({
            where: {
              channel: CommunicationChannel.WHATSAPP,
              senderConfig: { path: ['phoneNumberId'], equals: String(phoneNumberId) },
            },
          });
          if (!integration) continue;

          for (const msg of messages) {
            const fromPhone = String(msg.from || '').replace(/[^\d]/g, '');
            const text = String(msg.text?.body || msg.button?.text || '[Media / Interactive Reply]');
            const customerName = val?.contacts?.[0]?.profile?.name || undefined;

            // Link to matching Lead in this tenant if exists
            const matchingLead = await prisma.lead.findFirst({
              where: {
                organizationId: integration.organizationId,
                phone: { contains: fromPhone.slice(-10) },
                deletedAt: null,
              },
            });

            const conv = await prisma.whatsAppConversation.upsert({
              where: {
                organizationId_customerPhone: {
                  organizationId: integration.organizationId,
                  customerPhone: fromPhone,
                },
              },
              create: {
                organizationId: integration.organizationId,
                leadId: matchingLead?.id || null,
                customerPhone: fromPhone,
                customerName,
                lastCustomerMessageAt: new Date(),
                lastMessagePreview: text.slice(0, 200),
                unreadCount: 1,
              },
              update: {
                lastCustomerMessageAt: new Date(),
                lastMessagePreview: text.slice(0, 200),
                unreadCount: { increment: 1 },
                ...(matchingLead && !matchingLead.whatsappOptIn ? {} : {}),
              },
            });

            await prisma.whatsAppMessage.create({
              data: {
                conversationId: conv.id,
                organizationId: integration.organizationId,
                direction: 'INBOUND',
                messageType: msg.type || 'text',
                content: text,
                metaMessageId: msg.id || undefined,
                deliveryStatus: NotificationDeliveryStatus.DELIVERED,
              },
            });

            if (matchingLead) {
              await prisma.lead.update({
                where: { id: matchingLead.id },
                data: {
                  lastContactedAt: new Date(),
                  followUpStatus: 'CONTACTED',
                  whatsappOptIn: true,
                },
              });
              await prisma.leadActivity.create({
                data: {
                  organizationId: integration.organizationId,
                  leadId: matchingLead.id,
                  activityType: 'CUSTOMER_REPLY',
                  summary: `Customer replied via WhatsApp: "${text.slice(0, 120)}"`,
                },
              });
              if (this.customerReplyHook) {
                await this.customerReplyHook(integration.organizationId, matchingLead.id).catch(() => {});
              }
            }

            processedMessages += 1;
          }
        }
      }
    }

    return { processedStatuses, processedMessages };
  }

  /**
   * Provider delivery status callback handler for Email / SMS webhooks (Resend, Twilio, MSG91).
   */
  async processDeliveryCallback(
    channel: CommunicationChannel,
    payload: { providerMessageId?: string; MessageSid?: string; requestId?: string; status?: string; MessageStatus?: string; error?: string }
  ) {
    const providerId = payload.providerMessageId || payload.MessageSid || payload.requestId;
    if (!providerId) return { updated: 0 };

    const raw = String(payload.status || payload.MessageStatus || '').toUpperCase();
    const mapped =
      raw === 'DELIVERED' || raw === 'DELIVERY'
        ? NotificationDeliveryStatus.DELIVERED
        : raw === 'FAILED' || raw === 'UNDELIVERED' || raw === 'BOUNCED'
          ? NotificationDeliveryStatus.FAILED
          : NotificationDeliveryStatus.SENT;

    const res = await prisma.notificationLog.updateMany({
      where: { providerMessageId: providerId, channel },
      data: {
        status: mapped,
        ...(mapped === NotificationDeliveryStatus.DELIVERED ? { deliveredAt: new Date() } : {}),
        ...(mapped === NotificationDeliveryStatus.FAILED
          ? { failedAt: new Date(), errorMessage: payload.error || raw }
          : {}),
      },
    });

    return { updated: res.count };
  }

  async listWhatsAppConversations(organizationId: string) {
    return prisma.whatsAppConversation.findMany({
      where: { organizationId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
  }

  // Push Device Token Subscription Management
  async subscribePushDevice(
    organizationId: string,
    userId: string,
    dto: { deviceToken: string; platform?: string; deviceLabel?: string; userAgent?: string }
  ) {
    return prisma.pushDeviceSubscription.upsert({
      where: { userId_deviceToken: { userId, deviceToken: dto.deviceToken } },
      create: {
        organizationId,
        userId,
        deviceToken: dto.deviceToken,
        platform: dto.platform || 'WEB',
        deviceLabel: dto.deviceLabel || null,
        userAgent: dto.userAgent || null,
        isActive: true,
      },
      update: {
        organizationId,
        isActive: true,
        deviceLabel: dto.deviceLabel || undefined,
      },
    });
  }

  async unsubscribePushDevice(userId: string, deviceToken: string) {
    await prisma.pushDeviceSubscription.updateMany({
      where: { userId, deviceToken },
      data: { isActive: false },
    });
    return { unsubscribed: true };
  }

  async listUserPushDevices(organizationId: string, userId: string) {
    return prisma.pushDeviceSubscription.findMany({
      where: { organizationId, userId },
      orderBy: { updatedAt: 'desc' },
    });
  }
}

export const notificationDispatchService = new NotificationDispatchService();
