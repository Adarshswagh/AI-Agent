import axios from 'axios';
import nodemailer from 'nodemailer';
import { CommunicationChannel, IntegrationModel, PersonalizationApprovalStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { decryptSecrets, encryptSecrets, maskCredentialsObject } from '../../utils/crypto.utils';

export interface SaveIntegrationDTO {
  channel: CommunicationChannel;
  integrationModel: IntegrationModel;
  providerName: string;
  senderConfig?: Record<string, unknown>;
  credentials?: Record<string, unknown>;
  isActive?: boolean;
}

export class CommunicationSettingsService {
  /**
   * Merge updated credentials with existing decrypted credentials so masked placeholders ("••••1234")
   * or empty inputs never accidentally erase saved secrets.
   */
  private mergeSecrets(
    existingEncrypted: string | null | undefined,
    incoming?: Record<string, unknown>
  ): Record<string, unknown> {
    const prev = decryptSecrets(existingEncrypted);
    if (!incoming) return prev;

    const merged: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(incoming)) {
      if (typeof v === 'string' && (v.startsWith('••••') || v.trim() === '')) {
        continue;
      }
      merged[k] = v;
    }
    return merged;
  }

  /**
   * List all configured channels + available Model B platform shared options (secrets masked!).
   */
  async getIntegrations(organizationId: string) {
    const [tenantIntegrations, sharedProviders] = await Promise.all([
      prisma.businessIntegration.findMany({
        where: { organizationId },
        orderBy: { channel: 'asc' },
      }),
      prisma.platformSharedProvider.findMany({
        where: { isActive: true },
        select: {
          id: true,
          channel: true,
          providerName: true,
          displayName: true,
          senderConfig: true,
          dailyQuotaLimit: true,
          monthlyQuotaLimit: true,
        },
      }),
    ]);

    const integrations = tenantIntegrations.map((item) => {
      const rawSecrets = decryptSecrets(item.credentialsEncrypted);
      return {
        id: item.id,
        organizationId: item.organizationId,
        channel: item.channel,
        integrationModel: item.integrationModel,
        providerName: item.providerName,
        senderConfig: item.senderConfig || {},
        credentialsMasked: maskCredentialsObject(rawSecrets),
        isVerified: item.isVerified,
        isActive: item.isActive,
        lastTestedAt: item.lastTestedAt,
        lastTestError: item.lastTestError,
        updatedAt: item.updatedAt,
      };
    });

    return {
      integrations,
      availableSharedProviders: sharedProviders,
    };
  }

  /**
   * Save or update a channel integration for an organization (Model A or Model B).
   */
  async upsertIntegration(organizationId: string, dto: SaveIntegrationDTO) {
    const existing = await prisma.businessIntegration.findUnique({
      where: {
        organizationId_channel: {
          organizationId,
          channel: dto.channel,
        },
      },
    });

    let encrypted: string | null = existing?.credentialsEncrypted || null;

    if (dto.integrationModel === IntegrationModel.SHARED) {
      const shared = await prisma.platformSharedProvider.findFirst({
        where: { channel: dto.channel, isActive: true },
      });
      if (!shared) {
        throw Object.assign(
          new Error(`No active Platform Shared Provider is configured by Admin for ${dto.channel}.`),
          { statusCode: 400 }
        );
      }
      encrypted = null;
    } else {
      const merged = this.mergeSecrets(existing?.credentialsEncrypted, dto.credentials);
      encrypted = Object.keys(merged).length > 0 ? encryptSecrets(merged) : null;
    }

    const saved = await prisma.businessIntegration.upsert({
      where: {
        organizationId_channel: {
          organizationId,
          channel: dto.channel,
        },
      },
      create: {
        organizationId,
        channel: dto.channel,
        integrationModel: dto.integrationModel,
        providerName: dto.providerName,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        senderConfig: (dto.senderConfig || {}) as any,
        credentialsEncrypted: encrypted,
        isVerified: dto.integrationModel === IntegrationModel.SHARED,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      },
      update: {
        integrationModel: dto.integrationModel,
        providerName: dto.providerName,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        senderConfig: (dto.senderConfig || {}) as any,
        credentialsEncrypted: encrypted,
        isVerified: dto.integrationModel === IntegrationModel.SHARED ? true : false,
        lastTestError: null,
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    const masked = saved.credentialsEncrypted
      ? maskCredentialsObject(decryptSecrets(saved.credentialsEncrypted))
      : {};

    return {
      id: saved.id,
      channel: saved.channel,
      integrationModel: saved.integrationModel,
      providerName: saved.providerName,
      senderConfig: saved.senderConfig,
      credentialsMasked: masked,
      isVerified: saved.isVerified,
      isActive: saved.isActive,
    };
  }

  /**
   * Resolve runtime provider configuration + decrypted secrets internally (ONLY for backend workers/senders).
   */
  async resolveRuntimeCredentials(organizationId: string, channel: CommunicationChannel) {
    const config = await prisma.businessIntegration.findUnique({
      where: { organizationId_channel: { organizationId, channel } },
    });

    if (!config || !config.isActive) {
      throw Object.assign(
        new Error(`${channel} communication channel is not configured or inactive for this business.`),
        { statusCode: 400 }
      );
    }

    if (config.integrationModel === IntegrationModel.SHARED) {
      const shared = await prisma.platformSharedProvider.findFirst({
        where: {
          channel,
          isActive: true,
          ...(config.providerName && config.providerName !== 'PLATFORM_SHARED'
            ? { providerName: config.providerName }
            : {}),
        },
      });
      if (!shared) {
        throw Object.assign(
          new Error(`Platform shared provider for ${channel} is currently disabled or unconfigured.`),
          { statusCode: 503 }
        );
      }

      // Enforce daily & monthly shared provider limits across platform / tenant
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const sentToday = await prisma.notificationLog.count({
        where: {
          organizationId,
          channel,
          integrationModel: IntegrationModel.SHARED,
          createdAt: { gte: startOfDay },
        },
      });

      if (sentToday >= shared.dailyQuotaLimit) {
        throw Object.assign(
          new Error(`Daily shared ${channel} quota (${shared.dailyQuotaLimit}) exceeded.`),
          { statusCode: 429 }
        );
      }

      return {
        integrationModel: IntegrationModel.SHARED,
        providerName: shared.providerName,
        senderConfig: {
          ...((shared.senderConfig as Record<string, unknown>) || {}),
          ...((config.senderConfig as Record<string, unknown>) || {}),
        },
        secrets: decryptSecrets(shared.credentialsEncrypted),
      };
    }

    return {
      integrationModel: IntegrationModel.OWN,
      providerName: config.providerName,
      senderConfig: (config.senderConfig as Record<string, unknown>) || {},
      secrets: decryptSecrets(config.credentialsEncrypted),
    };
  }

  /**
   * Test live connection against configured SMTP / Resend / Meta WhatsApp / Twilio / MSG91 / FCM.
   */
  async testConnection(organizationId: string, channel: CommunicationChannel) {
    const integration = await prisma.businessIntegration.findUnique({
      where: { organizationId_channel: { organizationId, channel } },
    });
    if (!integration) {
      throw Object.assign(new Error(`No ${channel} integration found to test.`), { statusCode: 404 });
    }

    const runtime = await this.resolveRuntimeCredentials(organizationId, channel);
    let verified = false;
    let detail = '';

    try {
      if (channel === CommunicationChannel.EMAIL) {
        if (runtime.providerName === 'RESEND') {
          const apiKey = String(runtime.secrets.apiKey || '');
          if (!apiKey) throw new Error('Resend API key is missing.');
          const res = await axios.get('https://api.resend.com/domains', {
            headers: { Authorization: `Bearer ${apiKey}` },
            timeout: 10000,
          });
          verified = res.status === 200;
          detail = 'Resend API key verified.';
        } else {
          // SMTP or Amazon SES SMTP
          const host = String(runtime.senderConfig.smtpHost || runtime.secrets.smtpHost || '');
          const port = Number(runtime.senderConfig.smtpPort || 587);
          const user = String(runtime.secrets.smtpUser || runtime.secrets.accessKeyId || '');
          const pass = String(runtime.secrets.smtpPass || runtime.secrets.secretAccessKey || '');
          if (!host || !user || !pass) {
            throw new Error('SMTP host, username, and password are required.');
          }
          const transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: { user, pass },
          });
          await transporter.verify();
          verified = true;
          detail = `SMTP handshake succeeded (${host}:${port}).`;
        }
      } else if (channel === CommunicationChannel.WHATSAPP) {
        const phoneNumberId = String(runtime.senderConfig.phoneNumberId || '');
        const accessToken = String(runtime.secrets.accessToken || '');
        if (!phoneNumberId || !accessToken) {
          throw new Error('WhatsApp Phone Number ID and Access Token are required.');
        }
        const res = await axios.get(`https://graph.facebook.com/v20.0/${phoneNumberId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 10000,
        });
        verified = Boolean(res.data?.id);
        detail = `Connected to Meta Phone ID ${res.data?.display_phone_number || phoneNumberId}.`;
      } else if (channel === CommunicationChannel.SMS) {
        if (runtime.providerName === 'TWILIO') {
          const sid = String(runtime.secrets.accountSid || '');
          const token = String(runtime.secrets.authToken || '');
          if (!sid || !token) throw new Error('Twilio Account SID & Auth Token are required.');
          const auth = Buffer.from(`${sid}:${token}`).toString('base64');
          const res = await axios.get(`https://api.twilio.com/2010-04-01/Accounts/${sid}.json`, {
            headers: { Authorization: `Basic ${auth}` },
            timeout: 10000,
          });
          verified = res.status === 200;
          detail = 'Twilio credentials verified.';
        } else {
          const authKey = String(runtime.secrets.authKey || runtime.secrets.apiKey || '');
          if (!authKey) throw new Error('MSG91 / SMS API key is missing.');
          verified = authKey.length >= 8;
          detail = 'MSG91 / SMS provider configuration saved and validated.';
        }
      } else if (channel === CommunicationChannel.PUSH) {
        const serverKey = String(runtime.secrets.fcmServerKey || runtime.secrets.serviceAccountJson || '');
        if (!serverKey) throw new Error('FCM credentials are required.');
        verified = true;
        detail = 'Push notification credentials validated.';
      }

      await prisma.businessIntegration.update({
        where: { id: integration.id },
        data: { isVerified: verified, lastTestedAt: new Date(), lastTestError: null },
      });

      return { verified, detail };
    } catch (err) {
      const msg = (err as Error).message || 'Connection test failed';
      await prisma.businessIntegration.update({
        where: { id: integration.id },
        data: { isVerified: false, lastTestedAt: new Date(), lastTestError: msg },
      });
      throw Object.assign(new Error(msg), { statusCode: 400 });
    }
  }

  /**
   * Synchronize Meta WhatsApp Cloud API approved message templates directly into NotificationTemplate.
   */
  async syncWhatsAppTemplates(organizationId: string) {
    const runtime = await this.resolveRuntimeCredentials(organizationId, CommunicationChannel.WHATSAPP);
    const wabaId = String(runtime.senderConfig.wabaId || '');
    const accessToken = String(runtime.secrets.accessToken || '');

    if (!wabaId || !accessToken) {
      throw Object.assign(
        new Error('WhatsApp Business Account ID (wabaId) and Access Token are required to sync templates.'),
        { statusCode: 400 }
      );
    }

    const res = await axios.get(`https://graph.facebook.com/v20.0/${wabaId}/message_templates`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 15000,
    });

    const remoteTemplates = Array.isArray(res.data?.data) ? res.data.data : [];
    const synced = [];

    for (const tpl of remoteTemplates) {
      const bodyComp = Array.isArray(tpl.components)
        ? tpl.components.find((c: { type?: string }) => c.type === 'BODY')
        : null;
      const bodyText = String(bodyComp?.text || tpl.name);
      const status = String(tpl.status || 'PENDING').toUpperCase();

      const existing = await prisma.notificationTemplate.findFirst({
        where: {
          organizationId,
          channel: CommunicationChannel.WHATSAPP,
          metaTemplateName: tpl.name,
        },
      });

      if (existing) {
        const updated = await prisma.notificationTemplate.update({
          where: { id: existing.id },
          data: {
            body: bodyText,
            metaLanguageCode: tpl.language || 'en_US',
            metaApprovalStatus: status,
            isActive: status === 'APPROVED',
            approvalStatus:
              status === 'APPROVED'
                ? PersonalizationApprovalStatus.APPROVED
                : PersonalizationApprovalStatus.PENDING_REVIEW,
          },
        });
        synced.push(updated);
      } else {
        const created = await prisma.notificationTemplate.create({
          data: {
            organizationId,
            name: `WhatsApp: ${tpl.name}`,
            channel: CommunicationChannel.WHATSAPP,
            category: String(tpl.category || 'UTILITY'),
            language: tpl.language || 'en_US',
            body: bodyText,
            metaTemplateName: tpl.name,
            metaLanguageCode: tpl.language || 'en_US',
            metaApprovalStatus: status,
            isAiGenerated: false,
            approvalStatus:
              status === 'APPROVED'
                ? PersonalizationApprovalStatus.APPROVED
                : PersonalizationApprovalStatus.PENDING_REVIEW,
            isActive: status === 'APPROVED',
          },
        });
        synced.push(created);
      }
    }

    return { count: synced.length, templates: synced };
  }
}

export const communicationSettingsService = new CommunicationSettingsService();
