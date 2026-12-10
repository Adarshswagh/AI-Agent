import { WebPilotConfig, TrackingEventPayload } from '../core/types';
import { VisitorManager } from '../visitor/visitor';
import { SessionManager } from '../session/session';
import { TransportManager } from '../transport/transport';
import { generateUUID } from '../utils/device';

export class EventCollector {
  private config: WebPilotConfig;
  private visitorMgr: VisitorManager;
  private sessionMgr: SessionManager;
  private transport: TransportManager;
  private trackedScrollMilestones: Set<number> = new Set();
  private lastTrackedPath: string = '';
  private lastPageEnteredAt: number = Date.now();
  private lastPageUrl: string = '';

  constructor(
    config: WebPilotConfig,
    visitorMgr: VisitorManager,
    sessionMgr: SessionManager,
    transport: TransportManager
  ) {
    this.config = config;
    this.visitorMgr = visitorMgr;
    this.sessionMgr = sessionMgr;
    this.transport = transport;

    this.initAutoTracking();
  }

  private initAutoTracking(): void {
    if (typeof window === 'undefined') return;

    this.lastPageEnteredAt = Date.now();
    this.lastPageUrl = window.location.href;

    // 0. Session start event if a fresh session began
    if (this.sessionMgr.consumeNewSessionFlag()) {
      const session = this.sessionMgr.getSession();
      this.track('session_start', {
        landing_page: session.landingPage,
        source: session.source,
      });
    }

    // 1. Initial Page View
    if (this.config.autoPageView !== false) {
      this.trackPageView();
      this.setupSpaRouting();
    }

    // 2. Outbound Links
    if (this.config.autoOutboundLinks !== false) {
      this.setupOutboundLinkTracking();
    }

    // 3. Scroll Depth
    if (this.config.autoScrollDepth !== false) {
      this.setupScrollDepthTracking();
    }

    // 4. Page Exit lifecycle tracking
    this.setupPageExitTracking();
  }

  public trackPageView(title?: string, url?: string): void {
    const currentUrl = url || window.location.href;
    const currentTitle = title || document.title;
    const currentPath = window.location.pathname;

    // Avoid duplicate instantaneous calls for same path
    if (this.lastTrackedPath === currentPath) return;

    // Record time spent on previous SPA route before transitioning
    if (this.lastTrackedPath && this.lastPageUrl) {
      const durationSeconds = Math.max(1, Math.round((Date.now() - this.lastPageEnteredAt) / 1000));
      this.track('page_exit', {
        url: this.lastPageUrl,
        duration_seconds: durationSeconds,
      });
    }

    this.lastTrackedPath = currentPath;
    this.lastPageUrl = currentUrl;
    this.lastPageEnteredAt = Date.now();
    this.trackedScrollMilestones.clear();

    this.sessionMgr.recordPageView();

    this.track('page_view', {
      url: currentUrl,
      title: currentTitle,
      path: currentPath,
    });
  }

  public track(eventName: string, properties: Record<string, unknown> = {}): void {
    const visitor = this.visitorMgr.getVisitor();
    if (!visitor.consentGranted) return;

    const session = this.sessionMgr.getSession();
    if (eventName !== 'session_start' && this.sessionMgr.consumeNewSessionFlag()) {
      this.track('session_start', {
        landing_page: session.landingPage,
        source: session.source,
      });
    }
    this.sessionMgr.recordEvent();

    // Sanitize properties to prevent sensitive leakage
    const sanitizedProps = this.sanitizeProperties(properties);

    const payload: TrackingEventPayload = {
      eventId: generateUUID(),
      siteId: this.config.siteId,
      visitorId: visitor.anonymousId,
      sessionId: session.sessionId,
      eventName,
      eventCategory: (sanitizedProps.category as string) || 'GENERAL',
      eventProperties: sanitizedProps,
      pageUrl: window.location.href,
      pageTitle: document.title,
      referrer: document.referrer || '',
      timestamp: new Date().toISOString(),
      deviceType: visitor.deviceType,
      browser: visitor.browser,
      os: visitor.os,
      source: session.source,
      medium: session.medium,
      campaign: session.campaign,
    };

    this.transport.enqueue(payload);
  }

  private sanitizeProperties(props: Record<string, unknown>): Record<string, unknown> {
    const safe: Record<string, unknown> = {};
    const sensitiveKeys = /password|secret|token|card|cvv|ssn|auth|key/i;

    for (const [k, v] of Object.entries(props)) {
      if (sensitiveKeys.test(k)) {
        continue; // Strip restricted fields
      }
      if (typeof v === 'string' && v.length > 500) {
        safe[k] = v.substring(0, 500); // Length clamp
      } else {
        safe[k] = v;
      }
    }
    return safe;
  }

  private setupSpaRouting(): void {
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = (...args: Parameters<typeof history.pushState>) => {
      originalPushState.apply(history, args);
      setTimeout(() => this.trackPageView(), 50);
    };

    history.replaceState = (...args: Parameters<typeof history.replaceState>) => {
      originalReplaceState.apply(history, args);
      setTimeout(() => this.trackPageView(), 50);
    };

    window.addEventListener('popstate', () => {
      setTimeout(() => this.trackPageView(), 50);
    });
  }

  private setupOutboundLinkTracking(): void {
    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement)?.closest('a');
      if (!target || !target.href) return;

      try {
        const url = new URL(target.href);
        if (url.origin !== window.location.origin) {
          this.track('outbound_link_click', {
            target_url: target.href,
            anchor_text: (target.innerText || '').trim().substring(0, 100),
          });
        }
      } catch {
        // Ignore invalid URLs
      }
    });
  }

  private setupScrollDepthTracking(): void {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const winHeight = window.innerHeight;
          const docHeight = document.documentElement.scrollHeight;
          const scrollTop = window.scrollY || document.documentElement.scrollTop;

          if (docHeight <= winHeight) return;

          const scrollPercent = Math.min(
            100,
            Math.round(((scrollTop + winHeight) / docHeight) * 100)
          );

          const milestones = [25, 50, 75, 100];
          for (const milestone of milestones) {
            if (scrollPercent >= milestone && !this.trackedScrollMilestones.has(milestone)) {
              this.trackedScrollMilestones.add(milestone);
              this.track('scroll_depth', { depth_percent: milestone });
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    });
  }

  private setupPageExitTracking(): void {
    let exitedCurrentView = false;
    const emitPageExit = () => {
      if (exitedCurrentView) return;
      exitedCurrentView = true;
      const durationSeconds = Math.max(1, Math.round((Date.now() - this.lastPageEnteredAt) / 1000));
      this.track('page_exit', {
        url: this.lastPageUrl || window.location.href,
        duration_seconds: durationSeconds,
      });
    };

    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        emitPageExit();
      } else if (document.visibilityState === 'visible') {
        exitedCurrentView = false;
        this.lastPageEnteredAt = Date.now();
      }
    });

    window.addEventListener('pagehide', emitPageExit);
  }
}

