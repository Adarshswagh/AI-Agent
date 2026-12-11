import { WebPilotConfig, TrackingEventPayload } from '../core/types';
import { VisitorManager } from '../visitor/visitor';
import { SessionManager } from '../session/session';
import { TransportManager } from '../transport/transport';
import { generateUUID, detectTimezone, describeElement } from '../utils/device';

export class EventCollector {
  private config: WebPilotConfig;
  private visitorMgr: VisitorManager;
  private sessionMgr: SessionManager;
  private transport: TransportManager;
  private trackedScrollMilestones: Set<number> = new Set();
  private trackedFormsInteracted: Set<string> = new Set();
  private lastTrackedPath: string = '';
  private lastPageEnteredAt: number = Date.now();
  private lastPageUrl: string = '';
  private timezone: string | undefined = detectTimezone();
  private errorCount = 0;
  private recentClicks: Array<{ t: number; x: number; y: number }> = [];
  private lastRageAt = 0;
  private lcpValue = 0;
  private clsValue = 0;
  private inpValue = 0;
  private vitalsFlushedForPath = '';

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

    // 5. CTA Click & Rage Click tracking
    if (this.config.autoClickTracking !== false || this.config.autoRageClicks !== false) {
      this.setupClickAndRageTracking();
    }

    // 6. Form interaction & submission tracking (no PII/input values)
    if (this.config.autoFormTracking !== false) {
      this.setupFormTracking();
    }

    // 7. Core Web Vitals tracking
    if (this.config.autoWebVitals !== false) {
      this.setupWebVitalsTracking();
    }

    // 8. Runtime JS Error tracking
    if (this.config.autoErrorTracking !== false) {
      this.setupErrorTracking();
    }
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
    this.trackedFormsInteracted.clear();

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
      timezone: this.timezone,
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
              this.track('scroll_depth', {
                depth_percent: milestone,
                path: window.location.pathname,
              });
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

  private setupClickAndRageTracking(): void {
    document.addEventListener(
      'click',
      (e) => {
        const rawTarget = e.target as HTMLElement | null;
        if (!rawTarget) return;

        // Rage click detection (>= 3 rapid clicks within 1000ms and 35px radius)
        if (this.config.autoRageClicks !== false) {
          const now = Date.now();
          this.recentClicks = this.recentClicks.filter(
            (c) => now - c.t <= 1000 && Math.hypot(c.x - e.clientX, c.y - e.clientY) <= 35
          );
          this.recentClicks.push({ t: now, x: e.clientX, y: e.clientY });

          if (this.recentClicks.length >= 3 && now - this.lastRageAt > 2500) {
            this.lastRageAt = now;
            const info = describeElement(rawTarget);
            this.track('rage_click', {
              category: 'BEHAVIOUR',
              element_tag: info.tag,
              label: info.label,
              selector: info.selector,
              path: window.location.pathname,
              click_count: this.recentClicks.length,
            });
            this.recentClicks = [];
          }
        }

        // CTA / Button / Interactive element click tracking
        if (this.config.autoClickTracking !== false) {
          const ctaEl = rawTarget.closest(
            'button, a, [role="button"], input[type="submit"], input[type="button"], [data-wp-track]'
          ) as HTMLElement | null;
          if (!ctaEl) return;

          const info = describeElement(ctaEl);
          if (!info.label) return;

          const props: Record<string, unknown> = {
            category: 'ENGAGEMENT',
            element_tag: info.tag,
            label: info.label,
            selector: info.selector,
            path: window.location.pathname,
          };

          if (ctaEl instanceof HTMLAnchorElement && ctaEl.href) {
            try {
              const u = new URL(ctaEl.href);
              props.target_path = u.origin === window.location.origin ? u.pathname : u.href.substring(0, 200);
              props.is_external = u.origin !== window.location.origin;
            } catch {
              // ignore invalid href
            }
          }

          this.track('cta_click', props);
        }
      },
      { passive: true }
    );
  }

  private setupFormTracking(): void {
    document.addEventListener(
      'focusin',
      (e) => {
        const target = e.target as HTMLElement | null;
        const form = target?.closest('form');
        if (!form) return;
        const formKey = form.id || form.getAttribute('name') || form.getAttribute('action') || 'default_form';
        if (this.trackedFormsInteracted.has(formKey)) return;
        this.trackedFormsInteracted.add(formKey);
        this.track('form_interaction', {
          category: 'CONVERSION',
          form_id: formKey.substring(0, 80),
          path: window.location.pathname,
        });
      },
      { passive: true }
    );

    document.addEventListener('submit', (e) => {
      const form = e.target as HTMLFormElement | null;
      if (!form) return;
      const formKey = form.id || form.getAttribute('name') || form.getAttribute('action') || 'default_form';
      this.track('form_submit', {
        category: 'CONVERSION',
        form_id: formKey.substring(0, 80),
        path: window.location.pathname,
      });
    });
  }

  private getVitalRating(metric: string, value: number): 'good' | 'needs-improvement' | 'poor' {
    if (metric === 'LCP') return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    if (metric === 'CLS') return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    if (metric === 'TTFB') return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
    if (metric === 'INP') return value <= 200 ? 'good' : value <= 500 ? 'needs-improvement' : 'poor';
    return 'good';
  }

  private setupWebVitalsTracking(): void {
    if (typeof PerformanceObserver === 'undefined') return;

    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) this.lcpValue = Math.round(last.startTime);
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // unsupported
    }

    try {
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const ls = entry as any;
          if (!ls.hadRecentInput && typeof ls.value === 'number') {
            this.clsValue = Number((this.clsValue + ls.value).toFixed(4));
          }
        }
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch {
      // unsupported
    }

    try {
      const inpObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > this.inpValue) {
            this.inpValue = Math.round(entry.duration);
          }
        }
      });
      inpObserver.observe({ type: 'event', buffered: true });
    } catch {
      // unsupported
    }

    const flushVitals = () => {
      const currentPath = window.location.pathname;
      if (this.vitalsFlushedForPath === currentPath) return;
      this.vitalsFlushedForPath = currentPath;

      try {
        const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
        if (navEntries && navEntries.length > 0) {
          const ttfb = Math.round(navEntries[0].responseStart - navEntries[0].requestStart);
          if (ttfb > 0 && ttfb < 60000) {
            this.track('web_vital', {
              category: 'PERFORMANCE',
              metric: 'TTFB',
              value: ttfb,
              rating: this.getVitalRating('TTFB', ttfb),
              path: currentPath,
            });
          }
        }
      } catch {
        // ignore
      }

      if (this.lcpValue > 0) {
        this.track('web_vital', {
          category: 'PERFORMANCE',
          metric: 'LCP',
          value: this.lcpValue,
          rating: this.getVitalRating('LCP', this.lcpValue),
          path: currentPath,
        });
      }

      if (this.clsValue > 0) {
        this.track('web_vital', {
          category: 'PERFORMANCE',
          metric: 'CLS',
          value: this.clsValue,
          rating: this.getVitalRating('CLS', this.clsValue),
          path: currentPath,
        });
      }

      if (this.inpValue > 0) {
        this.track('web_vital', {
          category: 'PERFORMANCE',
          metric: 'INP',
          value: this.inpValue,
          rating: this.getVitalRating('INP', this.inpValue),
          path: currentPath,
        });
      }
    };

    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushVitals();
    });
    window.addEventListener('pagehide', flushVitals);
  }

  private setupErrorTracking(): void {
    window.addEventListener('error', (event) => {
      if (this.errorCount >= 10) return;
      this.errorCount += 1;
      const msg = (event.message || 'Script error').substring(0, 300);
      this.track('js_error', {
        category: 'ERROR',
        error_type: 'runtime_error',
        message: msg,
        source: (event.filename || '').substring(0, 200),
        lineno: event.lineno || 0,
        colno: event.colno || 0,
        path: window.location.pathname,
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      if (this.errorCount >= 10) return;
      this.errorCount += 1;
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
            ? event.reason
            : 'Unhandled promise rejection';
      this.track('js_error', {
        category: 'ERROR',
        error_type: 'unhandled_rejection',
        message: String(reason).substring(0, 300),
        path: window.location.pathname,
      });
    });
  }
}

