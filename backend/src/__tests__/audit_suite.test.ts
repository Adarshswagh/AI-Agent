import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { app } from '../app';
import { prisma } from '../config/database';
import { redisClient } from '../config/redis';
import { scanWorker } from '../queues/scan.queue';
import { trackingWorker } from '../queues/tracking.queue';
import { validateSafeUrl } from '../modules/scanner/ssrf.validator';
import { trackingService } from '../modules/tracking/tracking.service';
import { createWebsiteSchema } from '../modules/websites/website.validation';
import { IngestionEventSchema, BatchIngestionSchema } from '../modules/tracking/tracking.validator';
import { saveConfigurationSchema } from '../modules/business-configurations/configuration.validation';

let server: http.Server;
let baseUrl = '';
let dbAvailable = false;

const createdUserIds: string[] = [];
const createdOrgIds: string[] = [];

async function apiReq(path: string, options: RequestInit & { token?: string; orgId?: string } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.orgId) headers['x-organization-id'] = options.orgId;

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

describe('WebPilot AI Phase 1 & Phase 2 Security, Logic & Integration Suite', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    try {
      await prisma.$queryRaw`SELECT 1`;
      dbAvailable = true;
    } catch {
      dbAvailable = false;
    }
  });

  after(async () => {
    if (dbAvailable && (createdOrgIds.length > 0 || createdUserIds.length > 0)) {
      if (createdOrgIds.length > 0) {
        await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } }).catch(() => {});
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
      }
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (scanWorker) await scanWorker.close().catch(() => {});
    if (trackingWorker) await trackingWorker.close().catch(() => {});
    await prisma.$disconnect().catch(() => {});
    if (redisClient.status === 'ready' || redisClient.status === 'connect') {
      await redisClient.quit().catch(() => {});
    }
  });

  describe('SSRF & Origin Security Guards', () => {
    it('blocks localhost, private IPs, metadata IPs, and non-HTTP schemes', async () => {
      const dangerousUrls = [
        'http://127.0.0.1:5000/secret',
        'http://localhost:8000',
        'http://169.254.169.254/latest/meta-data',
        'http://192.168.1.1/admin',
        'http://10.0.0.1/internal',
        'ftp://files.example.com/data',
      ];

      for (const u of dangerousUrls) {
        const res = await validateSafeUrl(u);
        assert.equal(res.valid, false, `Expected SSRF block for ${u}`);
      }
    });

    it('enforces website origin matching and blocks unauthorized third-party origins', () => {
      // Exact domain and subdomain allowed
      assert.doesNotThrow(() => trackingService.verifyOrigin('example-store.com', 'https://example-store.com'));
      assert.doesNotThrow(() => trackingService.verifyOrigin('example-store.com', 'https://shop.example-store.com'));
      // Mobile / beacon without Origin header allowed
      assert.doesNotThrow(() => trackingService.verifyOrigin('example-store.com', undefined));
      // Unrelated domain blocked
      assert.throws(() => trackingService.verifyOrigin('example-store.com', 'https://attacker.evil.com'));
    });
  });

  describe('Request Schema Validation', () => {
    it('rejects invalid website URLs and allows valid HTTP/HTTPS URLs', () => {
      assert.equal(createWebsiteSchema.safeParse({ url: 'javascript:alert(1)' }).success, false);
      assert.equal(createWebsiteSchema.safeParse({ url: 'not a valid domain' }).success, false);
      assert.equal(createWebsiteSchema.safeParse({ url: 'https://validshop.com' }).success, true);
    });

    it('validates tracking ingestion schema and batch limits', () => {
      assert.equal(
        IngestionEventSchema.safeParse({
          eventId: 'e1',
          siteId: 'wp_1234',
          visitorId: 'v1',
          sessionId: 's1',
          eventName: 'page_view',
          pageUrl: 'https://example.com/',
          timestamp: new Date().toISOString(),
        }).success,
        true
      );

      const oversized = Array.from({ length: 55 }, (_, i) => ({
        eventId: `e_${i}`,
        siteId: 'wp_1234',
        visitorId: 'v1',
        sessionId: 's1',
        eventName: 'page_view',
        pageUrl: 'https://example.com/',
        timestamp: new Date().toISOString(),
      }));
      assert.equal(BatchIngestionSchema.safeParse({ events: oversized }).success, false);
    });

    it('validates business configuration payload schema', () => {
      assert.equal(saveConfigurationSchema.safeParse({ businessName: '' }).success, false);
      assert.equal(
        saveConfigurationSchema.safeParse({
          businessName: 'Acme Corp',
          selectedCategories: ['Cloud'],
          isDraft: false,
        }).success,
        true
      );
    });
  });

  describe('Public System & OpenAPI Endpoints', () => {
    it('serves /health, /sdk.js, and /api/openapi.json', async () => {
      const health = await apiReq('/health');
      assert.equal(health.status, 200);
      assert.equal(health.body.status, 'ok');

      const sdkRes = await fetch(`${baseUrl}/sdk.js`);
      assert.equal(sdkRes.status, 200);
      const sdkText = await sdkRes.text();
      assert.ok(sdkText.includes('WebPilot'), 'Compiled SDK bundle should define WebPilot');

      const openapi = await apiReq('/api/openapi.json');
      assert.equal(openapi.status, 200);
      assert.equal(openapi.body.openapi, '3.0.3');
    });
  });

  describe('Full DB-Backed Multi-Tenant, Config & Real Analytics Flow', () => {
    it('runs end-to-end Auth, Multi-Tenancy IDOR block, Required Field Enforcement, and Real Analytics math', async (t) => {
      if (!dbAvailable) {
        t.skip('PostgreSQL is not reachable in this environment');
        return;
      }

      const suffix = crypto.randomBytes(4).toString('hex');
      const emailA = `owner_a_${suffix}@test.webpilot.local`;
      const emailB = `owner_b_${suffix}@test.webpilot.local`;
      const password = 'TestPassword@123';

      // 1. Register Org A & Org B
      const regA = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Owner A',
          email: emailA,
          password,
          confirmPassword: password,
          organizationName: `Org A ${suffix}`,
          acceptTerms: true,
        }),
      });
      assert.equal(regA.status, 201);
      const tokenA = regA.body.data.accessToken;
      const orgAId = regA.body.data.organization.id;
      createdUserIds.push(regA.body.data.user.id);
      createdOrgIds.push(orgAId);

      // Duplicate email rejected
      const dupReg = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Dup User',
          email: emailA,
          password,
          confirmPassword: password,
          organizationName: 'Dup Org',
          acceptTerms: true,
        }),
      });
      assert.ok(dupReg.status >= 400);

      // Wrong password rejected
      const badLogin = await apiReq('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: emailA, password: 'WrongPassword!1' }),
      });
      assert.equal(badLogin.status, 401);

      const regB = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Owner B',
          email: emailB,
          password,
          confirmPassword: password,
          organizationName: `Org B ${suffix}`,
          acceptTerms: true,
        }),
      });
      assert.equal(regB.status, 201);
      const tokenB = regB.body.data.accessToken;
      const orgBId = regB.body.data.organization.id;
      createdUserIds.push(regB.body.data.user.id);
      createdOrgIds.push(orgBId);

      // 2. Register website under Org A
      const siteRes = await apiReq('/api/websites', {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          url: `https://store-${suffix}.example.com`,
          name: `Store ${suffix}`,
          businessName: `Store ${suffix} LLC`,
        }),
      });
      assert.equal(siteRes.status, 201);
      const websiteA = siteRes.body.data;
      assert.ok(websiteA.trackingSiteId.startsWith('wp_'));

      // 3. Cross-tenant isolation checks (Org B must NOT access Org A website or spoof header)
      const crossSiteRes = await apiReq(`/api/websites/${websiteA.id}`, {
        method: 'GET',
        token: tokenB,
        orgId: orgBId,
      });
      assert.ok(crossSiteRes.status >= 400);

      const spoofHeaderRes = await apiReq(`/api/analytics/overview?websiteId=${websiteA.id}`, {
        method: 'GET',
        token: tokenB,
        orgId: orgAId,
      });
      assert.equal(spoofHeaderRes.status, 403);

      // 4. Custom Required Field + Configuration Enforcement
      const fieldRes = await apiReq(`/api/business-fields/website/${websiteA.id}`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          fieldLabel: 'Merchant Tax ID',
          fieldType: 'TEXT',
          isRequired: true,
        }),
      });
      assert.equal(fieldRes.status, 201);
      const fieldKey = fieldRes.body.data.fieldKey;

      const missingConfig = await apiReq(`/api/business-configurations/website/${websiteA.id}`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          businessName: `Store ${suffix} LLC`,
          dynamicFieldValues: {},
          isDraft: false,
        }),
      });
      assert.equal(missingConfig.status, 400);

      const validConfig = await apiReq(`/api/business-configurations/website/${websiteA.id}`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          businessName: `Store ${suffix} LLC`,
          dynamicFieldValues: { [fieldKey]: 'TAX-9988' },
          isDraft: false,
        }),
      });
      assert.equal(validConfig.status, 200);

      // 5. Real Tracking Ingestion, Origin Blocking & Idempotency
      const blockedCollect = await apiReq('/api/v1/tracking/collect', {
        method: 'POST',
        headers: { Origin: 'https://evil-spoofer.com' },
        body: JSON.stringify({
          eventId: `evt_bad_${suffix}`,
          siteId: websiteA.trackingSiteId,
          visitorId: `vis_1_${suffix}`,
          sessionId: `ses_1_${suffix}`,
          eventName: 'page_view',
          pageUrl: `https://store-${suffix}.example.com/`,
          timestamp: new Date().toISOString(),
        }),
      });
      assert.equal(blockedCollect.status, 403);

      const t0 = new Date(Date.now() - 25000).toISOString();
      const t1 = new Date(Date.now() - 10000).toISOString();
      const t2 = new Date(Date.now() - 5000).toISOString();

      // Visitor 1: 2 pageviews + page_exit (NOT bounce)
      await trackingService.persistBatch(
        [
          {
            eventId: `evt_1_${suffix}`,
            siteId: websiteA.trackingSiteId,
            visitorId: `vis_1_${suffix}`,
            sessionId: `ses_1_${suffix}`,
            eventName: 'page_view',
            pageUrl: `https://store-${suffix}.example.com/`,
            pageTitle: 'Home',
            timestamp: t0,
            deviceType: 'desktop',
            browser: 'Chrome',
            os: 'Windows',
            source: 'google',
          },
          {
            eventId: `evt_2_${suffix}`,
            siteId: websiteA.trackingSiteId,
            visitorId: `vis_1_${suffix}`,
            sessionId: `ses_1_${suffix}`,
            eventName: 'page_view',
            pageUrl: `https://store-${suffix}.example.com/pricing`,
            pageTitle: 'Pricing',
            timestamp: t1,
            deviceType: 'desktop',
            browser: 'Chrome',
            os: 'Windows',
            source: 'google',
          },
          {
            eventId: `evt_2_exit_${suffix}`,
            siteId: websiteA.trackingSiteId,
            visitorId: `vis_1_${suffix}`,
            sessionId: `ses_1_${suffix}`,
            eventName: 'page_exit',
            eventProperties: { duration_seconds: 12, url: `https://store-${suffix}.example.com/pricing` },
            pageUrl: `https://store-${suffix}.example.com/pricing`,
            timestamp: t2,
            deviceType: 'desktop',
            browser: 'Chrome',
            os: 'Windows',
            source: 'google',
          },
        ],
        `https://store-${suffix}.example.com`
      );

      // Duplicate eventId ignored idempotently
      const dupEvt = await trackingService.persistEvent({
        eventId: `evt_1_${suffix}`,
        siteId: websiteA.trackingSiteId,
        visitorId: `vis_1_${suffix}`,
        sessionId: `ses_1_${suffix}`,
        eventName: 'page_view',
        pageUrl: `https://store-${suffix}.example.com/`,
        timestamp: t0,
      });
      assert.equal(dupEvt.status, 'duplicate_ignored');

      // Visitor 2: 1 pageview only (IS bounce)
      await trackingService.persistEvent({
        eventId: `evt_3_${suffix}`,
        siteId: websiteA.trackingSiteId,
        visitorId: `vis_2_${suffix}`,
        sessionId: `ses_2_${suffix}`,
        eventName: 'page_view',
        pageUrl: `https://store-${suffix}.example.com/`,
        pageTitle: 'Home',
        timestamp: t2,
        deviceType: 'mobile',
        browser: 'Safari',
        os: 'iOS',
        source: 'direct',
      });

      // Verify real calculated Overview metrics (2 visitors, 2 sessions, 3 pageviews, 50% bounce rate)
      const overviewRes = await apiReq(`/api/analytics/overview?websiteId=${websiteA.id}&range=30d`, {
        method: 'GET',
        token: tokenA,
        orgId: orgAId,
      });
      assert.equal(overviewRes.status, 200);
      assert.equal(overviewRes.body.data.uniqueVisitors, 2);
      assert.equal(overviewRes.body.data.totalSessions, 2);
      assert.equal(overviewRes.body.data.totalPageViews, 3);
      assert.equal(overviewRes.body.data.bounceRate, 50);

      // Verify Org B querying Org A's website returns 0 (IDOR prevented)
      const idorAnalytics = await apiReq(`/api/analytics/overview?websiteId=${websiteA.id}&range=30d`, {
        method: 'GET',
        token: tokenB,
        orgId: orgBId,
      });
      assert.equal(idorAnalytics.status, 200);
      assert.equal(idorAnalytics.body.data.totalSessions, 0);

      // Verify Page metrics show real duration and real 50% landing bounce rate on '/'
      const pagesRes = await apiReq(`/api/analytics/pages?websiteId=${websiteA.id}&range=30d`, {
        method: 'GET',
        token: tokenA,
        orgId: orgAId,
      });
      assert.equal(pagesRes.status, 200);
      const homePage = pagesRes.body.data.find((p: any) => p.path === '/');
      assert.ok(homePage);
      assert.equal(homePage.views, 2);
      assert.equal(homePage.bounceRate, 50);
      assert.equal(homePage.avgDuration, 15); // t1 - t0 = 15s (actual recorded delta!)
    });
  });
});
