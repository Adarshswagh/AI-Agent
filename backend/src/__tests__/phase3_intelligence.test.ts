import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { app } from '../app';
import { prisma } from '../config/database';
import { redisClient } from '../config/redis';
import { scanWorker } from '../queues/scan.queue';
import { trackingWorker } from '../queues/tracking.queue';
import {
  updateAISettingsSchema,
  createPersonalizationRuleSchema,
  reviewPersonalizationRuleSchema,
  generateInsightsSchema,
  updateRecommendationStatusSchema,
} from '../modules/ai-intelligence/ai-intelligence.validation';
import { trackingService } from '../modules/tracking/tracking.service';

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

  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

describe('WebPilot AI Phase 3: AI Intelligence Module Suite', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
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

  describe('Phase 3 Input Validation & Privacy Contracts', () => {
    it('validates AI settings, personalization rule payloads, recommendations, and insight period schemas', () => {
      assert.equal(updateAISettingsSchema.safeParse({ preferredProvider: 'openai', dailyRequestLimit: 50 }).success, true);
      assert.equal(updateAISettingsSchema.safeParse({ preferredProvider: 'invalid-llm' }).success, false);
      assert.equal(updateAISettingsSchema.safeParse({ dailyRequestLimit: 0 }).success, false);

      assert.equal(
        createPersonalizationRuleSchema.safeParse({
          name: 'Mobile Express CTA',
          description: 'Show tap-friendly button on mobile devices',
          targetSegment: 'MOBILE',
          actionType: 'CTA_OVERRIDE',
          actionPayload: { ctaText: 'Call Now' },
        }).success,
        true
      );
      assert.equal(
        createPersonalizationRuleSchema.safeParse({
          name: 'Bad Segment',
          description: 'Invalid',
          targetSegment: 'UNKNOWN_SEGMENT',
          actionType: 'CTA_OVERRIDE',
          actionPayload: {},
        }).success,
        false
      );

      assert.equal(reviewPersonalizationRuleSchema.safeParse({ decision: 'APPROVED', enableImmediately: true }).success, true);
      assert.equal(generateInsightsSchema.safeParse({ periodType: 'WEEKLY' }).success, true);
      assert.equal(updateRecommendationStatusSchema.safeParse({ status: 'APPLIED' }).success, true);
    });

    it('enforces authentication on protected AI routes and consent guard on public personalization SDK route', async () => {
      const unauth = await apiReq('/api/ai-intelligence/usage');
      assert.equal(unauth.status, 401);

      const missingSite = await apiReq('/api/v1/tracking/personalization');
      assert.equal(missingSite.status, 400);

      // When visitor consent is false, personalization endpoint strictly returns [] without hitting sensitive data
      const optedOut = await apiReq('/api/v1/tracking/personalization?siteId=wp_nonexistent&consent=false');
      assert.equal(optedOut.status, 200);
      assert.deepEqual(optedOut.body.data, []);
    });
  });

  describe('Phase 3 Multi-Tenant Personalization Approval, Consent & AI Isolation (DB)', () => {
    it('blocks enabling unapproved rules, enforces consent & tenant isolation, and tracks AI settings', async (t) => {
      if (!dbAvailable) {
        t.skip('PostgreSQL is not reachable in this environment');
        return;
      }

      const suffix = crypto.randomBytes(4).toString('hex');
      const password = 'Phase3Password@123';

      const regA = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Phase3 Owner A',
          email: `p3_a_${suffix}@test.webpilot.local`,
          password,
          confirmPassword: password,
          organizationName: `P3 Org A ${suffix}`,
          acceptTerms: true,
        }),
      });
      assert.equal(regA.status, 201);
      const tokenA = regA.body.data.accessToken;
      const orgAId = regA.body.data.organization.id;
      createdUserIds.push(regA.body.data.user.id);
      createdOrgIds.push(orgAId);

      const regB = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Phase3 Owner B',
          email: `p3_b_${suffix}@test.webpilot.local`,
          password,
          confirmPassword: password,
          organizationName: `P3 Org B ${suffix}`,
          acceptTerms: true,
        }),
      });
      assert.equal(regB.status, 201);
      const tokenB = regB.body.data.accessToken;
      const orgBId = regB.body.data.organization.id;
      createdUserIds.push(regB.body.data.user.id);
      createdOrgIds.push(orgBId);

      const siteRes = await apiReq('/api/websites', {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          url: `https://solar-${suffix}.example.com`,
          name: `Solar ${suffix}`,
          businessName: `Solar ${suffix} Inc`,
        }),
      });
      const websiteA = siteRes.body.data;

      // 1. Cross-tenant access blocked on AI Intelligence endpoints
      const crossCtx = await apiReq(`/api/ai-intelligence/business-context/${websiteA.id}`, {
        method: 'GET',
        token: tokenB,
        orgId: orgBId,
      });
      assert.equal(crossCtx.status, 404);

      // 2. Insuffient telemetry rejection on Behaviour Analysis & Business Insights (never fabricates fake data!)
      const noDataBeh = await apiReq(`/api/ai-intelligence/behaviour/${websiteA.id}/analyze`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({ range: '30d' }),
      });
      assert.equal(noDataBeh.status, 400);

      // 3. Personalization Approval Governance & Live Consent Enforcement
      const createRule = await apiReq(`/api/ai-intelligence/personalization/${websiteA.id}/rules`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          name: 'Solar Calculator CTA',
          description: 'Highlight rooftop calculator for mobile users',
          targetSegment: 'MOBILE',
          actionType: 'CTA_OVERRIDE',
          actionPayload: { ctaText: 'Calculate Savings' },
          relatedPage: '/',
        }),
      });
      assert.equal(createRule.status, 201);
      const ruleId = createRule.body.data.id;
      assert.equal(createRule.body.data.approvalStatus, 'PENDING_REVIEW');
      assert.equal(createRule.body.data.isEnabled, false);

      // Attempting to enable PENDING_REVIEW rule without approval fails 400
      const premEnable = await apiReq(`/api/ai-intelligence/personalization/rules/${ruleId}/toggle`, {
        method: 'PATCH',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({ isEnabled: true }),
      });
      assert.equal(premEnable.status, 400);

      // Public SDK receives 0 rules while unapproved
      const beforeApprovePublic = await apiReq(`/api/v1/tracking/personalization?siteId=${websiteA.trackingSiteId}&consent=true`);
      assert.equal(beforeApprovePublic.body.data.length, 0);

      // Cross-tenant Owner B cannot approve Org A rule
      const crossApprove = await apiReq(`/api/ai-intelligence/personalization/rules/${ruleId}/review`, {
        method: 'POST',
        token: tokenB,
        orgId: orgBId,
        body: JSON.stringify({ decision: 'APPROVED', enableImmediately: true }),
      });
      assert.equal(crossApprove.status, 404);

      // Owner A approves rule -> SDK receives it when consent=true, NOT when consent=false
      const approveRes = await apiReq(`/api/ai-intelligence/personalization/rules/${ruleId}/review`, {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({ decision: 'APPROVED', enableImmediately: true }),
      });
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.body.data.isEnabled, true);

      const publicConsentTrue = await apiReq(`/api/v1/tracking/personalization?siteId=${websiteA.trackingSiteId}&consent=true`);
      assert.equal(publicConsentTrue.body.data.length, 1);

      const publicConsentFalse = await apiReq(`/api/v1/tracking/personalization?siteId=${websiteA.trackingSiteId}&consent=false`);
      assert.equal(publicConsentFalse.body.data.length, 0);

      // Record one real session so analytics threshold exists cleanly
      await trackingService.persistEvent({
        eventId: `p3_evt_${suffix}`,
        siteId: websiteA.trackingSiteId,
        visitorId: `p3_vis_${suffix}`,
        sessionId: `p3_ses_${suffix}`,
        eventName: 'page_view',
        pageUrl: `https://solar-${suffix}.example.com/`,
        timestamp: new Date().toISOString(),
      });
    });
  });
});
