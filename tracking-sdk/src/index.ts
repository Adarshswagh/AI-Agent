import { WebPilotConfig } from './core/types';
import { VisitorManager } from './visitor/visitor';
import { SessionManager } from './session/session';
import { TransportManager } from './transport/transport';
import { EventCollector } from './events/collector';

class WebPilotSDK {
  private config: WebPilotConfig | null = null;
  private visitorMgr!: VisitorManager;
  private sessionMgr!: SessionManager;
  private transport!: TransportManager;
  private collector!: EventCollector;
  private initialized = false;

  public init(config: WebPilotConfig): void {
    if (this.initialized) {
      if (config.debug) console.warn('[WebPilot SDK] Already initialized.');
      return;
    }

    if (!config.siteId) {
      console.error('[WebPilot SDK] Initialization error: siteId is required.');
      return;
    }

    this.config = {
      endpoint: 'http://localhost:5000',
      autoPageView: true,
      autoOutboundLinks: true,
      autoScrollDepth: true,
      autoClickTracking: true,
      autoRageClicks: true,
      autoWebVitals: true,
      autoErrorTracking: true,
      autoFormTracking: true,
      sessionTimeoutMinutes: 30,
      batchIntervalMs: 2500,
      maxBatchSize: 10,
      debug: false,
      respectDoNotTrack: true,
      ...config,
    };

    const dntEnabled =
      typeof navigator !== 'undefined' &&
      (navigator.doNotTrack === '1' ||
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).doNotTrack === '1');

    this.visitorMgr = new VisitorManager();
    if (this.config.respectDoNotTrack && dntEnabled) {
      this.visitorMgr.setConsent(false);
      if (this.config.debug) {
        console.info('[WebPilot SDK] Browser Do-Not-Track (DNT) is active; telemetry paused unless consent is explicitly granted.');
      }
    }
    this.sessionMgr = new SessionManager(this.config.sessionTimeoutMinutes);
    this.transport = new TransportManager(
      this.config.endpoint!,
      this.config.batchIntervalMs,
      this.config.maxBatchSize,
      this.config.debug
    );
    this.collector = new EventCollector(
      this.config,
      this.visitorMgr,
      this.sessionMgr,
      this.transport
    );

    this.initialized = true;

    if (this.config.debug) {
      console.log('[WebPilot SDK] Initialized successfully with siteId:', this.config.siteId);
    }
  }

  public track(eventName: string, properties?: Record<string, unknown>): void {
    if (!this.assertInitialized()) return;
    this.collector.track(eventName, properties);
  }

  public trackPageView(title?: string, url?: string): void {
    if (!this.assertInitialized()) return;
    this.collector.trackPageView(title, url);
  }

  public identify(options: { user_id?: string; email?: string; name?: string }): void {
    if (!this.assertInitialized()) return;
    const resolvedId =
      options.name && options.email
        ? `${options.name} (${options.email})`
        : options.email || options.name || options.user_id || '';
    if (!resolvedId) return;

    this.visitorMgr.identify(resolvedId);
    this.track('identify', {
      external_user_id: resolvedId,
      email: options.email,
      name: options.name,
    });
  }

  public setConsent(options: { analytics: boolean }): void {
    if (!this.assertInitialized()) return;
    this.visitorMgr.setConsent(options.analytics);
  }

  public flush(): Promise<void> {
    if (!this.assertInitialized()) return Promise.resolve();
    return this.transport.flush();
  }

  public getVisitorId(): string | null {
    if (!this.assertInitialized()) return null;
    return this.visitorMgr.getVisitor().anonymousId;
  }

  public getSessionId(): string | null {
    if (!this.assertInitialized()) return null;
    return this.sessionMgr.getSession().sessionId;
  }

  /**
   * Fetch owner-approved, active personalization rules matching the current non-PII visitor segment.
   * Respects visitor consent status strictly.
   */
  public async getPersonalizations(): Promise<Array<{
    id: string;
    name: string;
    targetSegment: string;
    actionType: string;
    actionPayload: Record<string, unknown>;
    relatedPage?: string | null;
  }>> {
    if (!this.assertInitialized() || !this.config) return [];
    const visitor = this.visitorMgr.getVisitor();
    if (!visitor.consentGranted) return [];

    const endpoint = (this.config.endpoint || '').replace(/\/+$/, '');
    const url = `${endpoint}/api/v1/tracking/personalization?siteId=${encodeURIComponent(this.config.siteId)}&consent=true`;
    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const json = await res.json();
      const rules = Array.isArray(json?.data) ? json.data : [];
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
      const session = this.sessionMgr.getSession();

      return rules.filter((r: { targetSegment: string; relatedPage?: string | null }) => {
        if (r.relatedPage && r.relatedPage !== '*' && r.relatedPage !== currentPath) return false;
        const seg = (r.targetSegment || '').toUpperCase();
        if (seg === 'NEW_VISITOR') return visitor.isNew;
        if (seg === 'RETURNING_VISITOR') return !visitor.isNew;
        if (seg === 'MOBILE') return visitor.deviceType === 'mobile';
        if (seg === 'DESKTOP') return visitor.deviceType === 'desktop';
        if (seg === 'TABLET') return visitor.deviceType === 'tablet';
        if (seg === 'REFERRAL') return session.source !== 'direct';
        return true;
      });
    } catch {
      return [];
    }
  }

  private assertInitialized(): boolean {
    if (!this.initialized) {
      console.error('[WebPilot SDK] SDK called before init(). Call WebPilot.init({ siteId: ... }) first.');
      return false;
    }
    return true;
  }
}

// Global instance
export const WebPilot = new WebPilotSDK();

// Auto-initialize if loaded via `<script data-site-id="...">`
if (typeof window !== 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).WebPilot = WebPilot;

  const currentScript = document.currentScript as HTMLScriptElement | null;
  if (currentScript) {
    const siteId = currentScript.getAttribute('data-site-id');
    let inferredEndpoint: string | undefined;
    if (currentScript.src) {
      try {
        inferredEndpoint = new URL(currentScript.src).origin;
      } catch {
        inferredEndpoint = undefined;
      }
    }
    const endpoint = currentScript.getAttribute('data-endpoint') || inferredEndpoint;
    const debug = currentScript.hasAttribute('data-debug');
    const respectDntAttr = currentScript.getAttribute('data-respect-dnt');
    const respectDoNotTrack = respectDntAttr === null ? true : respectDntAttr !== 'false';

    if (siteId) {
      WebPilot.init({
        siteId,
        endpoint,
        debug,
        respectDoNotTrack,
      });
    }
  }
}

export default WebPilot;

