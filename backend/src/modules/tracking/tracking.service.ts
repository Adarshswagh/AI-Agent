import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { IngestionEventDto, SessionStartDto, SessionEndDto } from './tracking.types';
import { enqueueTrackingEvents } from '../../queues/tracking.queue';

const TIMEZONE_COUNTRY_FALLBACK: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'Europe/London': 'GB',
  'Asia/Dubai': 'AE',
  'Asia/Singapore': 'SG',
  'Australia/Sydney': 'AU',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Asia/Tokyo': 'JP',
  'America/Toronto': 'CA',
};

export class TrackingService {
  private resolveGeo(dto: { country?: string; city?: string; region?: string; timezone?: string }) {
    let country = dto.country?.trim() || undefined;
    if (!country && dto.timezone && TIMEZONE_COUNTRY_FALLBACK[dto.timezone]) {
      country = TIMEZONE_COUNTRY_FALLBACK[dto.timezone];
    }
    const city =
      dto.city?.trim() ||
      (dto.timezone && dto.timezone.includes('/') ? dto.timezone.split('/').pop()?.replace(/_/g, ' ') : undefined);
    return {
      country: country || null,
      city: city || null,
      region: dto.region?.trim() || null,
      timezone: dto.timezone?.trim() || null,
    };
  }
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
   * Verify client Origin matches the registered website domain (or app dashboard for test pings).
   * Mobile APKs and beacon transports without an Origin header are permitted by design.
   */
  verifyOrigin(websiteDomain: string, clientOrigin?: string): void {
    if (!clientOrigin) return;

    let originHost = '';
    try {
      originHost = new URL(clientOrigin).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      throw Object.assign(new Error('Invalid tracking request origin header.'), { statusCode: 403 });
    }

    // Allow dashboard origin for verification ping button
    try {
      const dashboardHost = new URL(env.FRONTEND_URL).hostname.toLowerCase().replace(/^www\./, '');
      if (originHost === dashboardHost) return;
    } catch {
      // Ignore invalid FRONTEND_URL
    }

    // Allow localhost in non-production testing
    if (env.NODE_ENV !== 'production' && (originHost === 'localhost' || originHost === '127.0.0.1')) {
      return;
    }

    const normalizedDomain = websiteDomain.toLowerCase().replace(/^www\./, '').trim();
    if (!normalizedDomain) return;

    const isExactOrSubdomain =
      originHost === normalizedDomain || originHost.endsWith(`.${normalizedDomain}`);

    if (!isExactOrSubdomain) {
      throw Object.assign(
        new Error(`Unauthorized tracking origin "${originHost}" for domain "${normalizedDomain}".`),
        { statusCode: 403 }
      );
    }
  }

  /**
   * Validate event timestamp (reject absurd future timestamps > 24h ahead).
   */
  private parseValidTimestamp(ts: string): Date {
    const parsed = new Date(ts);
    if (isNaN(parsed.getTime())) {
      return new Date();
    }
    const maxFutureMs = Date.now() + 24 * 60 * 60 * 1000;
    if (parsed.getTime() > maxFutureMs) {
      throw Object.assign(new Error('Invalid event timestamp: too far in the future.'), { statusCode: 400 });
    }
    return parsed;
  }

  /**
   * Entry point from HTTP POST /collect: validate website + origin + enqueue to BullMQ/worker.
   */
  async processEvent(dto: IngestionEventDto, clientOrigin?: string) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) {
      throw Object.assign(
        new Error(`Unauthorized tracking request: invalid or unregistered siteId "${dto.siteId}".`),
        { statusCode: 403 }
      );
    }

    this.verifyOrigin(website.domain, clientOrigin);
    this.parseValidTimestamp(dto.timestamp);

    const queueInfo = await enqueueTrackingEvents([dto], clientOrigin);
    return {
      status: queueInfo.queued ? 'queued' : 'success',
      eventId: dto.eventId,
      websiteId: website.id,
    };
  }

  /**
   * Entry point from HTTP POST /batch: validate all siteIds/origins and enqueue batch.
   */
  async processBatch(events: IngestionEventDto[], clientOrigin?: string) {
    const validatedEvents: IngestionEventDto[] = [];
    const errors: Array<{ eventId: string; status: string; error: string }> = [];
    const siteCache = new Map<string, Awaited<ReturnType<TrackingService['resolveWebsite']>>>();

    for (const evt of events) {
      try {
        let website = siteCache.get(evt.siteId);
        if (website === undefined) {
          website = await this.resolveWebsite(evt.siteId);
          siteCache.set(evt.siteId, website);
        }
        if (!website) {
          throw new Error(`Invalid siteId "${evt.siteId}"`);
        }
        this.verifyOrigin(website.domain, clientOrigin);
        this.parseValidTimestamp(evt.timestamp);
        validatedEvents.push(evt);
      } catch (err) {
        errors.push({
          eventId: evt.eventId,
          status: 'error',
          error: (err as Error).message,
        });
      }
    }

    if (validatedEvents.length > 0) {
      await enqueueTrackingEvents(validatedEvents, clientOrigin);
    }

    return {
      total: events.length,
      processed: validatedEvents.length,
      rejected: errors.length,
      errors,
    };
  }

  /**
   * Worker persistence method: idempotently persist visitor, session, pageview, and event in DB.
   */
  async persistEvent(dto: IngestionEventDto, clientOrigin?: string) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) {
      throw new Error(`Unauthorized tracking request: invalid or unregistered siteId "${dto.siteId}".`);
    }
    this.verifyOrigin(website.domain, clientOrigin);

    const validDate = this.parseValidTimestamp(dto.timestamp);
    const geo = this.resolveGeo(dto);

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

    try {
      return await prisma.$transaction(async (tx) => {
        const existingEvent = await tx.trackingEvent.findUnique({
          where: { eventId: dto.eventId },
          select: { eventId: true },
        });
        if (existingEvent) {
          return { status: 'duplicate_ignored', eventId: dto.eventId };
        }

        const visitor = await tx.visitor.upsert({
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
            country: geo.country,
            city: geo.city,
            region: geo.region,
            timezone: geo.timezone,
            externalUserId: identifiedId || null,
          },
          update: {
            lastSeenAt: validDate,
            deviceType: dto.deviceType || undefined,
            browser: dto.browser || undefined,
            operatingSystem: dto.os || undefined,
            ...(geo.country ? { country: geo.country } : {}),
            ...(geo.city ? { city: geo.city } : {}),
            ...(geo.region ? { region: geo.region } : {}),
            ...(geo.timezone ? { timezone: geo.timezone } : {}),
            ...(identifiedId ? { externalUserId: identifiedId } : {}),
          },
        });

        const session = await tx.session.upsert({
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
            exitPage: dto.pageUrl,
            referrer: dto.referrer || null,
            source: dto.source || 'direct',
            medium: dto.medium || null,
            campaign: dto.campaign || null,
            deviceType: dto.deviceType || 'desktop',
            browser: dto.browser || 'Unknown',
            operatingSystem: dto.os || 'Unknown',
            country: geo.country,
            city: geo.city,
            pageViewCount: dto.eventName === 'page_view' ? 1 : 0,
            eventCount: 1,
            isBounce: true,
            durationSeconds: 0,
          },
          update: {
            lastActivityAt: validDate,
            exitPage: dto.pageUrl,
            eventCount: { increment: 1 },
            pageViewCount: dto.eventName === 'page_view' ? { increment: 1 } : undefined,
          },
        });

        const sessionDurationSec = Math.max(
          0,
          Math.floor((validDate.getTime() - session.startedAt.getTime()) / 1000)
        );
        // Accurate bounce definition: single-page-view session is a bounce unless > 1 page_view
        await tx.session.update({
          where: { id: session.id },
          data: {
            durationSeconds: sessionDurationSec,
            isBounce: session.pageViewCount <= 1,
          },
        });

        // Calculate actual page engagement duration from page_exit events or prior page_view timestamp
        if (dto.eventName === 'page_exit') {
          const explicitDur = Number((dto.eventProperties as Record<string, unknown> | undefined)?.duration_seconds);
          const targetUrl = String((dto.eventProperties as Record<string, unknown> | undefined)?.url || dto.pageUrl);
          const lastPv = await tx.pageView.findFirst({
            where: { sessionId: session.id, pageUrl: targetUrl },
            orderBy: { timestamp: 'desc' },
          });
          if (lastPv && lastPv.durationSeconds === 0) {
            const computed = !isNaN(explicitDur) && explicitDur > 0
              ? Math.min(3600, Math.round(explicitDur))
              : Math.max(1, Math.min(3600, Math.round((validDate.getTime() - lastPv.timestamp.getTime()) / 1000)));
            await tx.pageView.update({
              where: { id: lastPv.id },
              data: { durationSeconds: computed },
            });
          }
        } else if (dto.eventName === 'page_view') {
          const prevPv = await tx.pageView.findFirst({
            where: { sessionId: session.id, durationSeconds: 0 },
            orderBy: { timestamp: 'desc' },
          });
          if (prevPv) {
            const computed = Math.max(1, Math.min(1800, Math.round((validDate.getTime() - prevPv.timestamp.getTime()) / 1000)));
            await tx.pageView.update({
              where: { id: prevPv.id },
              data: { durationSeconds: computed },
            });
          }

          await tx.pageView.create({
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

        const trackingEvent = await tx.trackingEvent.create({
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
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { status: 'duplicate_ignored', eventId: dto.eventId };
      }
      throw err;
    }
  }

  /**
   * Worker batch persistence helper.
   */
  async persistBatch(events: IngestionEventDto[], clientOrigin?: string) {
    const results = [];
    for (const evt of events) {
      try {
        results.push(await this.persistEvent(evt, clientOrigin));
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
  async startSession(dto: SessionStartDto, clientOrigin?: string) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) throw Object.assign(new Error('Invalid siteId'), { statusCode: 403 });
    this.verifyOrigin(website.domain, clientOrigin);

    const geo = this.resolveGeo(dto);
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
        country: geo.country,
        city: geo.city,
        region: geo.region,
        timezone: geo.timezone,
      },
      update: {
        lastSeenAt: new Date(),
        ...(geo.country ? { country: geo.country } : {}),
        ...(geo.city ? { city: geo.city } : {}),
        ...(geo.timezone ? { timezone: geo.timezone } : {}),
      },
    });

    const now = dto.timestamp ? this.parseValidTimestamp(dto.timestamp) : new Date();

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
        country: geo.country,
        city: geo.city,
      },
      update: {
        lastActivityAt: now,
      },
    });
  }

  /**
   * Explicit Session End
   */
  async endSession(dto: SessionEndDto, clientOrigin?: string) {
    const website = await this.resolveWebsite(dto.siteId);
    if (!website) throw Object.assign(new Error('Invalid siteId'), { statusCode: 403 });
    this.verifyOrigin(website.domain, clientOrigin);

    const now = dto.timestamp ? this.parseValidTimestamp(dto.timestamp) : new Date();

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
   * Check tracking status for a website (tenant-scoped when called from dashboard).
   */
  async getWebsiteTrackingStatus(siteId: string, organizationId?: string) {
    const website = await prisma.website.findFirst({
      where: {
        OR: [{ trackingSiteId: siteId }, { id: siteId }],
        ...(organizationId ? { organizationId } : {}),
      },
      select: {
        id: true,
        organizationId: true,
        domain: true,
        name: true,
        trackingSiteId: true,
      },
    });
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
    const isActive = diffHours < 48;

    return {
      installed: true,
      status: isActive ? 'ACTIVE' : 'INACTIVE',
      totalEvents,
      lastEvent,
    };
  }
}

export const trackingService = new TrackingService();
