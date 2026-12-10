import { SessionInfo } from '../core/types';
import { generateUUID, detectTrafficSource, parseUtmParams } from '../utils/device';

const SESSION_STORAGE_KEY = '_wp_sid';
const SESSION_META_KEY = '_wp_smeta';
const DEFAULT_TIMEOUT_MINUTES = 30;

export class SessionManager {
  private session: SessionInfo;
  private timeoutMs: number;

  constructor(timeoutMinutes: number = DEFAULT_TIMEOUT_MINUTES) {
    this.timeoutMs = timeoutMinutes * 60 * 1000;
    this.session = this.initSession();
  }

  private initSession(): SessionInfo {
    const now = Date.now();
    let sessionId = this.getStoredValue(SESSION_STORAGE_KEY);
    let meta: Partial<SessionInfo> = {};

    try {
      const stored = this.getStoredValue(SESSION_META_KEY);
      if (stored) {
        meta = JSON.parse(stored);
      }
    } catch {
      // Ignore parse failure
    }

    // Check if previous session expired
    const isExpired = !sessionId || !meta.lastActivityAt || now - meta.lastActivityAt > this.timeoutMs;

    if (isExpired) {
      sessionId = generateUUID();
      const referrer = typeof document !== 'undefined' ? document.referrer : '';
      const utm = parseUtmParams();
      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

      this.session = {
        sessionId,
        isNew: true,
        startedAt: now,
        lastActivityAt: now,
        pageViewCount: 0,
        eventCount: 0,
        landingPage: currentUrl,
        referrer,
        source: utm.source || detectTrafficSource(referrer),
        medium: utm.medium,
        campaign: utm.campaign,
      };
      this.saveSession();
    } else {
      this.session = {
        sessionId: sessionId!,
        isNew: false,
        startedAt: meta.startedAt || now,
        lastActivityAt: now,
        pageViewCount: meta.pageViewCount || 0,
        eventCount: meta.eventCount || 0,
        landingPage: meta.landingPage || (typeof window !== 'undefined' ? window.location.href : ''),
        referrer: meta.referrer || (typeof document !== 'undefined' ? document.referrer : ''),
        source: meta.source || 'direct',
        medium: meta.medium,
        campaign: meta.campaign,
      };
      this.saveSession();
    }

    return this.session;
  }

  public getSession(): SessionInfo {
    const now = Date.now();
    if (now - this.session.lastActivityAt > this.timeoutMs) {
      // Expired, renew
      return this.initSession();
    }
    this.session.lastActivityAt = now;
    this.saveSession();
    return this.session;
  }

  public consumeNewSessionFlag(): boolean {
    const wasNew = Boolean(this.session.isNew);
    if (wasNew) {
      this.session.isNew = false;
      this.saveSession();
    }
    return wasNew;
  }

  public recordPageView(): void {
    this.session.pageViewCount += 1;
    this.session.eventCount += 1;
    this.session.lastActivityAt = Date.now();
    this.saveSession();
  }

  public recordEvent(): void {
    this.session.eventCount += 1;
    this.session.lastActivityAt = Date.now();
    this.saveSession();
  }

  private saveSession(): void {
    try {
      this.setStoredValue(SESSION_STORAGE_KEY, this.session.sessionId);
      this.setStoredValue(SESSION_META_KEY, JSON.stringify(this.session));
    } catch {
      // Storage failure
    }
  }

  private getStoredValue(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return sessionStorage.getItem(key);
    } catch {
      const match = document.cookie.match(new RegExp('(^|;\\s*)(' + key + ')=([^;]*)'));
      return match ? decodeURIComponent(match[3]) : null;
    }
  }

  private setStoredValue(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Session storage failed
    }

    try {
      document.cookie = `${key}=${encodeURIComponent(value)}; path=/; SameSite=Lax`;
    } catch {
      // Cookie blocked
    }
  }
}

