import { VisitorInfo } from '../core/types';
import { detectDeviceType, detectBrowser, detectOS, parseUtmParams, generateUUID } from '../utils/device';

const VISITOR_STORAGE_KEY = '_wp_vid';
const VISITOR_META_KEY = '_wp_vmeta';

export class VisitorManager {
  private visitor: VisitorInfo;

  constructor() {
    this.visitor = this.initVisitor();
  }

  private initVisitor(): VisitorInfo {
    const now = Date.now();
    let anonymousId = this.getStoredValue(VISITOR_STORAGE_KEY);
    let isNew = false;
    let meta: Partial<VisitorInfo> = {};

    try {
      const storedMeta = this.getStoredValue(VISITOR_META_KEY);
      if (storedMeta) {
        meta = JSON.parse(storedMeta);
      }
    } catch {
      // Ignore parse failure
    }

    if (!anonymousId) {
      anonymousId = generateUUID();
      isNew = true;
      this.setStoredValue(VISITOR_STORAGE_KEY, anonymousId);
    }

    const utm = parseUtmParams();
    const referrer = typeof document !== 'undefined' ? document.referrer : '';

    const visitorInfo: VisitorInfo = {
      anonymousId,
      isNew,
      firstSeenAt: meta.firstSeenAt || now,
      lastSeenAt: now,
      externalUserId: meta.externalUserId,
      consentGranted: meta.consentGranted !== undefined ? meta.consentGranted : true,
      deviceType: detectDeviceType(),
      browser: detectBrowser(),
      os: detectOS(),
      firstReferrer: meta.firstReferrer || referrer,
      firstUtmSource: meta.firstUtmSource || utm.source,
    };

    this.saveMeta(visitorInfo);
    return visitorInfo;
  }

  public getVisitor(): VisitorInfo {
    this.visitor.lastSeenAt = Date.now();
    this.saveMeta(this.visitor);
    return this.visitor;
  }

  public identify(externalUserId: string): void {
    this.visitor.externalUserId = externalUserId;
    this.saveMeta(this.visitor);
  }

  public setConsent(granted: boolean): void {
    this.visitor.consentGranted = granted;
    this.saveMeta(this.visitor);
  }

  private saveMeta(info: VisitorInfo): void {
    try {
      this.setStoredValue(VISITOR_META_KEY, JSON.stringify({
        firstSeenAt: info.firstSeenAt,
        lastSeenAt: info.lastSeenAt,
        firstReferrer: info.firstReferrer,
        firstUtmSource: info.firstUtmSource,
        externalUserId: info.externalUserId,
        consentGranted: info.consentGranted,
      }));
    } catch {
      // Ignore storage errors
    }
  }

  private getStoredValue(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const val = localStorage.getItem(key);
      if (val) return val;
    } catch {
      // LocalStorage blocked
    }

    // Cookie fallback
    const match = document.cookie.match(new RegExp('(^|;\\s*)(' + key + ')=([^;]*)'));
    return match ? decodeURIComponent(match[3]) : null;
  }

  private setStoredValue(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, value);
    } catch {
      // LocalStorage blocked
    }

    // Cookie fallback (1 year expiration)
    try {
      const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
      document.cookie = `${key}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
    } catch {
      // Cookie blocked
    }
  }
}

