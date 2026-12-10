import { prisma } from '../../config/database';
import { IngestionEventDto, SessionStartDto, SessionEndDto } from './tracking.types';

export class TrackingService {
  /**
   * Verify that a siteId exists and is valid.
   */
  async resolveWebsite(siteId: string) {
    return prisma.website.findFirst({
      where: {
        OR: [{ trackingSiteId: siteId }, { id: siteId }],
      },
      select: {
        id: true,
        organizationId: true,
        domain: true,
        name: true,
        trackingSiteId: true,
      },
    });
  }

  /**
   * Process a single tracking event.
   */
  async processEvent(dto: IngestionEventDto, clientOrigin?: string) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) {
      throw new Error(`Unauthorized tracking request: invalid or unregistered siteId "${dto.siteId}".`);
    }

    // Check for duplicate event (idempotency)
    const existingEvent = await prisma.trackingEvent.findUnique({
      where: { eventId: dto.eventId },
    });
    if (existingEvent) {
      return { status: 'duplicate_ignored', eventId: dto.eventId };
    }

    const eventDate = new Date(dto.timestamp);
    const validDate = isNaN(eventDate.getTime()) ? new Date() : eventDate;

    const identifiedId =
      dto.eventName === 'identify' && dto.eventProperties
        ? (() => {
            const props = dto.eventProperties as Record<string, unknown>;
            const name = typeof props.name === 'string' ? props.name.trim() : '';
            const email = typeof props.email === 'string' ? props.email.trim() : '';
            const ext = typeof props.external_user_id === 'string' ? props.external_user_id.trim() : '';
            if (name && email && !ext.includes(name)) return `${name} (${email})`;
            return ext || email || name || undefined;
          })()
        : undefined;

    // 1. Upsert Visitor
    const visitor = await prisma.visitor.upsert({
      where: {
        websiteId_anonymousId: {
          websiteId: website.id,
          anonymousId: dto.visitorId,
        },
      },
      create: {
        websiteId: website.id,
        anonymousId: dto.visitorId,
        firstSeenAt: validDate,
        lastSeenAt: validDate,
        firstReferrer: dto.referrer || null,
        firstUtmSource: dto.source || null,
        deviceType: dto.deviceType || 'desktop',
        browser: dto.browser || 'Unknown',
        operatingSystem: dto.os || 'Unknown',
        externalUserId: identifiedId || null,
      },
      update: {
        lastSeenAt: validDate,
        deviceType: dto.deviceType || undefined,
        browser: dto.browser || undefined,
        operatingSystem: dto.os || undefined,
        ...(identifiedId ? { externalUserId: identifiedId } : {}),
      },
    });

    // 2. Upsert Session
    const session = await prisma.session.upsert({
      where: {
        websiteId_sessionId: {
          websiteId: website.id,
          sessionId: dto.sessionId,
        },
      },
      create: {
        websiteId: website.id,
        sessionId: dto.sessionId,
        visitorId: visitor.id,
        startedAt: validDate,
        lastActivityAt: validDate,
        landingPage: dto.pageUrl,
        referrer: dto.referrer || null,
        source: dto.source || 'direct',
        medium: dto.medium || null,
        campaign: dto.campaign || null,
        deviceType: dto.deviceType || 'desktop',
        browser: dto.browser || 'Unknown',
        operatingSystem: dto.os || 'Unknown',
        pageViewCount: dto.eventName === 'page_view' ? 1 : 0,
        eventCount: 1,
        isBounce: true,
        durationSeconds: 0,
      },
      update: {
        lastActivityAt: validDate,
        eventCount: { increment: 1 },
        pageViewCount: dto.eventName === 'page_view' ? { increment: 1 } : undefined,
        isBounce: false, // More than 1 event in session
      },
    });

    // Update session duration
    const sessionDurationSec = Math.max(
      0,
      Math.floor((validDate.getTime() - session.startedAt.getTime()) / 1000)
    );
    await prisma.session.update({
      where: { id: session.id },
      data: { durationSeconds: sessionDurationSec },
    });

    // 3. Create PageView record if event is page_view
    if (dto.eventName === 'page_view') {
      await prisma.pageView.create({
        data: {
          websiteId: website.id,
          visitorId: visitor.id,
          sessionId: session.id,
          pageUrl: dto.pageUrl,
          pageTitle: dto.pageTitle || null,
          referrer: dto.referrer || null,
          timestamp: validDate,
        },
      });
    }

    // 4. Save TrackingEvent
    const trackingEvent = await prisma.trackingEvent.create({
      data: {
        eventId: dto.eventId,
        websiteId: website.id,
        visitorId: visitor.id,
        sessionId: session.id,
        eventName: dto.eventName,
        eventCategory: dto.eventCategory || 'GENERAL',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        eventProperties: (dto.eventProperties as any) || {},
        pageUrl: dto.pageUrl,
        pageTitle: dto.pageTitle || null,
        referrer: dto.referrer || null,
        timestamp: validDate,
      },
    });

    return {
      status: 'success',
      eventId: trackingEvent.eventId,
      websiteId: website.id,
      visitorId: visitor.id,
      sessionId: session.id,
    };
  }

  /**
   * Process a batch of events.
   */
  async processBatch(events: IngestionEventDto[], clientOrigin?: string) {
    const results = [];
    for (const evt of events) {
      try {
        const res = await this.processEvent(evt, clientOrigin);
        results.push(res);
      } catch (err) {
        results.push({
          status: 'error',
          eventId: evt.eventId,
          error: (err as Error).message,
        });
      }
    }
    return {
      total: events.length,
      processed: results.filter((r) => r.status === 'success').length,
      results,
    };
  }

  /**
   * Explicit Session Start
   */
  async startSession(dto: SessionStartDto) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) throw new Error('Invalid siteId');

    const visitor = await prisma.visitor.upsert({
      where: {
        websiteId_anonymousId: {
          websiteId: website.id,
          anonymousId: dto.visitorId,
        },
      },
      create: {
        websiteId: website.id,
        anonymousId: dto.visitorId,
        deviceType: dto.deviceType || 'desktop',
        browser: dto.browser || 'Unknown',
        operatingSystem: dto.os || 'Unknown',
      },
      update: {
        lastSeenAt: new Date(),
      },
    });

    const now = dto.timestamp ? new Date(dto.timestamp) : new Date();

    return prisma.session.upsert({
      where: {
        websiteId_sessionId: {
          websiteId: website.id,
          sessionId: dto.sessionId,
        },
      },
      create: {
        websiteId: website.id,
        sessionId: dto.sessionId,
        visitorId: visitor.id,
        startedAt: now,
        lastActivityAt: now,
        landingPage: dto.landingPage,
        referrer: dto.referrer || null,
        source: dto.source || 'direct',
        medium: dto.medium || null,
        campaign: dto.campaign || null,
        deviceType: dto.deviceType || 'desktop',
        browser: dto.browser || 'Unknown',
        operatingSystem: dto.os || 'Unknown',
      },
      update: {
        lastActivityAt: now,
      },
    });
  }

  /**
   * Explicit Session End
   */
  async endSession(dto: SessionEndDto) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) throw new Error('Invalid siteId');

    const now = dto.timestamp ? new Date(dto.timestamp) : new Date();

    return prisma.session.updateMany({
      where: {
        websiteId: website.id,
        sessionId: dto.sessionId,
      },
      data: {
        endedAt: now,
        status: 'COMPLETED',
        exitPage: dto.exitPage || undefined,
        durationSeconds: dto.durationSeconds !== undefined ? dto.durationSeconds : undefined,
      },
    });
  }

  /**
   * Check tracking status for a website.
   */
  async getWebsiteTrackingStatus(siteId: string) {
    const website = await this.resolveWebsite(siteId);
    if (!website) return { installed: false, status: 'NOT_FOUND' };

    const lastEvent = await prisma.trackingEvent.findFirst({
      where: { websiteId: website.id },
      orderBy: { timestamp: 'desc' },
      select: {
        eventName: true,
        pageUrl: true,
        timestamp: true,
        receivedAt: true,
      },
    });

    const totalEvents = await prisma.trackingEvent.count({
      where: { websiteId: website.id },
    });

    if (!lastEvent) {
      return {
        installed: false,
        status: 'WAITING_FOR_FIRST_EVENT',
        totalEvents: 0,
        lastEvent: null,
      };
    }

    const diffHours = (Date.now() - new Date(lastEvent.timestamp).getTime()) / (1000 * 60 * 60);
    const isActive = diffHours < 48; // Active if event received in last 48 hours

    return {
      installed: true,
      status: isActive ? 'ACTIVE' : 'INACTIVE',
      totalEvents,
      lastEvent,
    };
  }
}

export const trackingService = new TrackingService();

