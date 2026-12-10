import { TrackingEventPayload } from '../core/types';

export class TransportManager {
  private queue: TrackingEventPayload[] = [];
  private endpoint: string;
  private batchIntervalMs: number;
  private maxBatchSize: number;
  private timer: number | null = null;
  private isFlushing = false;
  private retryCount = 0;
  private nextRetryAt = 0;
  private debug = false;

  constructor(
    endpoint: string,
    batchIntervalMs: number = 3000,
    maxBatchSize: number = 10,
    debug: boolean = false
  ) {
    this.endpoint = endpoint.replace(/\/+$/, '');
    this.batchIntervalMs = batchIntervalMs;
    this.maxBatchSize = maxBatchSize;
    this.debug = debug;

    this.startBatchTimer();
    this.setupPageUnloadHandler();
  }

  public enqueue(event: TrackingEventPayload): void {
    this.queue.push(event);

    if (this.debug) {
      console.log('[WebPilot SDK] Event queued:', event.eventName, event);
    }

    if (this.queue.length >= this.maxBatchSize) {
      this.flush();
    }
  }

  private startBatchTimer(): void {
    if (typeof window === 'undefined') return;
    this.timer = window.setInterval(() => {
      if (this.queue.length > 0 && Date.now() >= this.nextRetryAt) {
        this.flush();
      }
    }, this.batchIntervalMs);
  }

  public async flush(): Promise<void> {
    if (this.isFlushing || this.queue.length === 0) return;
    if (Date.now() < this.nextRetryAt) return;
    this.isFlushing = true;

    const batch = this.queue.splice(0, this.maxBatchSize);

    try {
      const url = `${this.endpoint}/api/v1/tracking/batch`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events: batch }),
        keepalive: true,
      });

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }

      this.retryCount = 0;
      this.nextRetryAt = 0;

      if (this.debug) {
        console.log(`[WebPilot SDK] Successfully flushed batch of ${batch.length} events.`);
      }
    } catch (err) {
      this.retryCount = Math.min(this.retryCount + 1, 5);
      const backoffMs = Math.min(30000, 1000 * Math.pow(2, this.retryCount));
      this.nextRetryAt = Date.now() + backoffMs;

      if (this.debug) {
        console.warn(`[WebPilot SDK] Batch delivery failed, retrying in ${backoffMs}ms:`, err);
      }
      // Re-queue events with limit to prevent unbounded memory growth
      if (this.queue.length < 100) {
        this.queue.unshift(...batch);
      }
    } finally {
      this.isFlushing = false;
    }
  }

  private setupPageUnloadHandler(): void {
    if (typeof window === 'undefined') return;

    const flushOnUnload = () => {
      if (this.queue.length === 0) return;
      const batch = this.queue.splice(0, this.queue.length);
      const url = `${this.endpoint}/api/v1/tracking/batch`;

      if (navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ events: batch })], { type: 'application/json' });
        navigator.sendBeacon(url, blob);
      } else {
        // Fallback synchronous or keepalive fetch
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ events: batch }),
          keepalive: true,
        }).catch(() => {});
      }
    };

    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushOnUnload();
      }
    });

    window.addEventListener('pagehide', flushOnUnload);
    window.addEventListener('beforeunload', flushOnUnload);
  }

  public destroy(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

