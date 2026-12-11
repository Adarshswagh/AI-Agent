import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPathname,
  matchesUrlPattern,
  computePercentDelta,
  toCsv,
  getPreviousDateFilter,
} from '../modules/analytics/analytics-helpers';
import { IngestionEventSchema } from '../modules/tracking/tracking.validator';

describe('Advanced Analytics Helpers & Tracking Validation', () => {
  it('extracts pathnames safely from full URLs and relative paths', () => {
    assert.equal(extractPathname('https://jhamtani.com/landingpage/ace-ayodhya?utm_source=meta'), '/landingpage/ace-ayodhya');
    assert.equal(extractPathname('/projects?tab=2'), '/projects');
    assert.equal(extractPathname(null), '/');
  });

  it('matches exact, nested, and wildcard URL patterns for custom funnels', () => {
    assert.equal(matchesUrlPattern('/landingpage/ace-ayodhya', '/landingpage/*'), true);
    assert.equal(matchesUrlPattern('/projects/spacebiz', '/projects*'), true);
    assert.equal(matchesUrlPattern('/contact', '/projects*'), false);
    assert.equal(matchesUrlPattern('/contact', '/contact'), true);
  });

  it('computes period-over-period percentage deltas accurately', () => {
    assert.equal(computePercentDelta(120, 100), 20);
    assert.equal(computePercentDelta(75, 100), -25);
    assert.equal(computePercentDelta(10, 0), 100);
    assert.equal(computePercentDelta(0, 0), 0);
  });

  it('computes non-overlapping previous date ranges', () => {
    const from = new Date('2026-12-01T00:00:00.000Z');
    const to = new Date('2026-12-08T00:00:00.000Z');
    const { prevFrom, prevTo } = getPreviousDateFilter(from, to);
    assert.ok(prevTo.getTime() < from.getTime());
    assert.equal(prevTo.getTime() - prevFrom.getTime(), to.getTime() - from.getTime());
  });

  it('formats RFC-4180 CSV with proper quote and comma escaping', () => {
    const csv = toCsv(['Path', 'Title'], [
      ['/projects', 'Projects, Pune'],
      ['/about', 'He said "Hello"'],
    ]);
    assert.equal(csv, 'Path,Title\n/projects,"Projects, Pune"\n/about,"He said ""Hello"""');
  });

  it('accepts geo and timezone fields in IngestionEventSchema', () => {
    const parsed = IngestionEventSchema.parse({
      eventId: 'evt_123',
      siteId: 'site_abc',
      visitorId: 'vis_123',
      sessionId: 'ses_123',
      eventName: 'cta_click',
      pageUrl: 'https://jhamtani.com/projects',
      timestamp: new Date().toISOString(),
      country: 'IN',
      city: 'Pune',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(parsed.country, 'IN');
    assert.equal(parsed.city, 'Pune');
    assert.equal(parsed.timezone, 'Asia/Kolkata');
  });
});
