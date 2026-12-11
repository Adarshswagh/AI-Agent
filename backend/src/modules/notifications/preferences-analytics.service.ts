import { CommunicationChannel, NotificationDeliveryStatus } from '@prisma/client';
import { prisma } from '../../config/database';

export const DEFAULT_PREFERENCE_EVENTS = [
  { eventType: 'NEW_LEAD', label: 'New Lead Alerts', isMandatory: false },
  { eventType: 'LEAD_ASSIGNED', label: 'Lead Assigned / Reassigned', isMandatory: false },
  { eventType: 'FOLLOW_UP', label: 'Follow-up Reminders', isMandatory: false },
  { eventType: 'APPOINTMENT', label: 'Appointment Notifications', isMandatory: false },
  { eventType: 'DAILY_REPORT', label: 'Daily Summary Reports', isMandatory: false },
  { eventType: 'TEAM_ACTIVITY', label: 'Team Activity Updates', isMandatory: false },
  { eventType: 'MANAGER_ALERT', label: 'Escalation & Manager Alerts', isMandatory: true },
  { eventType: 'INTEGRATION_FAILED', label: 'Failed Integration Alerts', isMandatory: true },
];

export class PreferencesAndAnalyticsService {
  async getPreferences(organizationId: string, userId: string) {
    const stored = await prisma.notificationPreference.findMany({
      where: { organizationId, userId },
    });
    const map = new Map(stored.map((s) => [s.eventType, s]));

    return DEFAULT_PREFERENCE_EVENTS.map((def) => {
      const existing = map.get(def.eventType);
      return {
        eventType: def.eventType,
        label: def.label,
        isMandatory: def.isMandatory,
        emailEnabled: existing ? existing.emailEnabled : true,
        smsEnabled: existing ? existing.smsEnabled : false,
        whatsappEnabled: existing ? existing.whatsappEnabled : false,
        pushEnabled: existing ? existing.pushEnabled : true,
        consentGranted: existing ? existing.consentGranted : true,
      };
    });
  }

  async updatePreference(
    organizationId: string,
    userId: string,
    dto: {
      eventType: string;
      emailEnabled: boolean;
      smsEnabled: boolean;
      whatsappEnabled: boolean;
      pushEnabled: boolean;
      consentGranted?: boolean;
    }
  ) {
    const def = DEFAULT_PREFERENCE_EVENTS.find((d) => d.eventType === dto.eventType);
    const isMandatory = Boolean(def?.isMandatory);

    // Mandatory operational alerts keep at least Email enabled
    const safeEmail = isMandatory ? true : dto.emailEnabled;

    return prisma.notificationPreference.upsert({
      where: {
        organizationId_userId_eventType: {
          organizationId,
          userId,
          eventType: dto.eventType,
        },
      },
      create: {
        organizationId,
        userId,
        eventType: dto.eventType,
        emailEnabled: safeEmail,
        smsEnabled: dto.smsEnabled,
        whatsappEnabled: dto.whatsappEnabled,
        pushEnabled: dto.pushEnabled,
        isMandatory,
        consentGranted: isMandatory ? true : (dto.consentGranted ?? true),
      },
      update: {
        emailEnabled: safeEmail,
        smsEnabled: dto.smsEnabled,
        whatsappEnabled: dto.whatsappEnabled,
        pushEnabled: dto.pushEnabled,
        consentGranted: isMandatory ? true : (dto.consentGranted ?? true),
      },
    });
  }

  async listLogs(
    organizationId: string,
    filters?: {
      channel?: CommunicationChannel;
      status?: NotificationDeliveryStatus;
      websiteId?: string;
      leadId?: string;
      automationId?: string;
      startDate?: string;
      endDate?: string;
    }
  ) {
    const createdAt: Record<string, Date> = {};
    if (filters?.startDate) createdAt.gte = new Date(filters.startDate);
    if (filters?.endDate) createdAt.lte = new Date(filters.endDate);

    return prisma.notificationLog.findMany({
      where: {
        organizationId,
        ...(filters?.channel ? { channel: filters.channel } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.websiteId ? { websiteId: filters.websiteId } : {}),
        ...(filters?.leadId ? { leadId: filters.leadId } : {}),
        ...(filters?.automationId ? { automationId: filters.automationId } : {}),
        ...(Object.keys(createdAt).length > 0 ? { createdAt } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: {
        website: { select: { name: true } },
        lead: { select: { customerName: true } },
        automation: { select: { name: true } },
      },
    });
  }

  async getAnalytics(organizationId: string, days: number = 30, websiteId?: string) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const [logs, runs] = await Promise.all([
      prisma.notificationLog.findMany({
        where: {
          organizationId,
          createdAt: { gte: since },
          ...(websiteId ? { websiteId } : {}),
        },
        select: { channel: true, provider: true, status: true, retryCount: true },
      }),
      prisma.notificationAutomationRun.findMany({
        where: {
          organizationId,
          startedAt: { gte: since },
          ...(websiteId ? { automation: { OR: [{ websiteId }, { websiteId: null }] } } : {}),
        },
        select: { status: true },
      }),
    ]);

    const summary = {
      totalNotifications: logs.length,
      sent: logs.filter((l) => l.status === NotificationDeliveryStatus.SENT).length,
      delivered: logs.filter(
        (l) =>
          l.status === NotificationDeliveryStatus.DELIVERED ||
          l.status === NotificationDeliveryStatus.READ
      ).length,
      failed: logs.filter((l) => l.status === NotificationDeliveryStatus.FAILED).length,
      pending: logs.filter((l) => l.status === NotificationDeliveryStatus.QUEUED).length,
      retried: logs.filter((l) => l.retryCount > 0 || l.status === NotificationDeliveryStatus.RETRIED)
        .length,
    };

    const byChannel: Record<string, { total: number; delivered: number; failed: number }> = {};
    const byProvider: Record<string, { total: number; delivered: number; failed: number }> = {};

    for (const l of logs) {
      if (!byChannel[l.channel]) byChannel[l.channel] = { total: 0, delivered: 0, failed: 0 };
      byChannel[l.channel].total += 1;
      if (l.status === 'DELIVERED' || l.status === 'READ') byChannel[l.channel].delivered += 1;
      if (l.status === 'FAILED') byChannel[l.channel].failed += 1;

      if (!byProvider[l.provider]) byProvider[l.provider] = { total: 0, delivered: 0, failed: 0 };
      byProvider[l.provider].total += 1;
      if (l.status === 'DELIVERED' || l.status === 'READ') byProvider[l.provider].delivered += 1;
      if (l.status === 'FAILED') byProvider[l.provider].failed += 1;
    }

    const automationStats = {
      totalRuns: runs.length,
      completed: runs.filter((r) => r.status === 'COMPLETED').length,
      waitingDelay: runs.filter((r) => r.status === 'WAITING_DELAY').length,
      failed: runs.filter((r) => r.status === 'FAILED').length,
    };

    return {
      summary,
      channelStats: Object.entries(byChannel).map(([channel, s]) => ({ channel, ...s })),
      providerStats: Object.entries(byProvider).map(([provider, s]) => ({ provider, ...s })),
      automationStats,
    };
  }
}

export const preferencesAndAnalyticsService = new PreferencesAndAnalyticsService();
