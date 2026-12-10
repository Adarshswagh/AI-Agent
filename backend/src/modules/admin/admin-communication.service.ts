import { CommunicationChannel } from '@prisma/client';
import { prisma } from '../../config/database';
import { decryptSecrets, encryptSecrets, maskCredentialsObject } from '../../utils/crypto.utils';

export class AdminCommunicationService {
  async listSharedProviders() {
    const providers = await prisma.platformSharedProvider.findMany({
      orderBy: [{ channel: 'asc' }, { providerName: 'asc' }],
    });

    return providers.map((p) => ({
      id: p.id,
      channel: p.channel,
      providerName: p.providerName,
      displayName: p.displayName,
      senderConfig: p.senderConfig || {},
      credentialsMasked: maskCredentialsObject(decryptSecrets(p.credentialsEncrypted)),
      dailyQuotaLimit: p.dailyQuotaLimit,
      monthlyQuotaLimit: p.monthlyQuotaLimit,
      isActive: p.isActive,
      updatedAt: p.updatedAt,
    }));
  }

  async upsertSharedProvider(dto: {
    channel: CommunicationChannel;
    providerName: string;
    displayName: string;
    senderConfig?: Record<string, unknown>;
    credentials?: Record<string, unknown>;
    dailyQuotaLimit?: number;
    monthlyQuotaLimit?: number;
    isActive?: boolean;
  }) {
    const existing = await prisma.platformSharedProvider.findUnique({
      where: {
        channel_providerName: {
          channel: dto.channel,
          providerName: dto.providerName,
        },
      },
    });

    const prevSecrets = existing ? decryptSecrets(existing.credentialsEncrypted) : {};
    const merged: Record<string, unknown> = { ...prevSecrets };
    if (dto.credentials) {
      for (const [k, v] of Object.entries(dto.credentials)) {
        if (typeof v === 'string' && (v.startsWith('••••') || v.trim() === '')) continue;
        merged[k] = v;
      }
    }

    const saved = await prisma.platformSharedProvider.upsert({
      where: {
        channel_providerName: {
          channel: dto.channel,
          providerName: dto.providerName,
        },
      },
      create: {
        channel: dto.channel,
        providerName: dto.providerName,
        displayName: dto.displayName,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        senderConfig: (dto.senderConfig || {}) as any,
        credentialsEncrypted: encryptSecrets(merged),
        dailyQuotaLimit: dto.dailyQuotaLimit ?? 1000,
        monthlyQuotaLimit: dto.monthlyQuotaLimit ?? 25000,
        isActive: dto.isActive ?? true,
      },
      update: {
        displayName: dto.displayName,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        senderConfig: (dto.senderConfig || {}) as any,
        credentialsEncrypted: encryptSecrets(merged),
        dailyQuotaLimit: dto.dailyQuotaLimit ?? existing?.dailyQuotaLimit ?? 1000,
        monthlyQuotaLimit: dto.monthlyQuotaLimit ?? existing?.monthlyQuotaLimit ?? 25000,
        isActive: dto.isActive ?? existing?.isActive ?? true,
      },
    });

    return {
      id: saved.id,
      channel: saved.channel,
      providerName: saved.providerName,
      displayName: saved.displayName,
      senderConfig: saved.senderConfig,
      credentialsMasked: maskCredentialsObject(decryptSecrets(saved.credentialsEncrypted)),
      dailyQuotaLimit: saved.dailyQuotaLimit,
      monthlyQuotaLimit: saved.monthlyQuotaLimit,
      isActive: saved.isActive,
    };
  }
}

export const adminCommunicationService = new AdminCommunicationService();
