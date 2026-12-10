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
      sessionTimeoutMinutes: 30,
      batchIntervalMs: 2500,
      maxBatchSize: 10,
      debug: false,
      ...config,
    };

    this.visitorMgr = new VisitorManager();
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

    if (siteId) {
      WebPilot.init({
        siteId,
        endpoint,
        debug,
      });
    }
  }
}

export default WebPilot;

