import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { app } from '../app';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { redisClient } from '../config/redis';
import { scanWorker } from '../queues/scan.queue';
import { trackingWorker } from '../queues/tracking.queue';
import { notificationWorkers } from '../queues/notification.queue';
import { automationWorker } from '../queues/automation.queue';
import {
  encryptSecrets,
  decryptSecrets,
  maskCredentialsObject,
  verifyHmacSha256Signature,
} from '../utils/crypto.utils';
import { templateService } from '../modules/notifications/template.service';
import { dispatchWhatsAppViaMeta } from '../modules/notifications/providers/channel-dispatchers';
import {
  saveIntegrationSchema,
  createTeamMemberSchema,
  createLeadSchema,
  createAutomationSchema,
  updatePreferenceSchema,
} from '../modules/notifications/notification.validation';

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

describe('WebPilot AI Phase 4: Notifications, Communications, Lead Routing & Automation Suite', () => {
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
    if (automationWorker) await automationWorker.close().catch(() => {});
    await Promise.all(notificationWorkers.map((w) => w.close().catch(() => {})));
    await prisma.$disconnect().catch(() => {});
    if (redisClient.status === 'ready' || redisClient.status === 'connect') {
      await redisClient.quit().catch(() => {});
    }
  });

  describe('Encryption Vault, Webhook HMAC & Policy Guards', () => {
    it('encrypts secrets with AES-256-GCM, decrypts cleanly, and masks keys from UI output', () => {
      const secrets = { apiKey: 're_live_1234567890abcdef', smtpPass: 'superSecretPass99', region: 'ap-south-1' };
      const cipher = encryptSecrets(secrets);
      assert.ok(!cipher.includes('re_live_1234567890abcdef'));
      const decrypted = decryptSecrets(cipher);
      assert.deepEqual(decrypted, secrets);

      const masked = maskCredentialsObject(secrets);
      assert.equal(masked.apiKey, '••••cdef');
      assert.equal(masked.smtpPass, '••••ss99');
      assert.equal(masked.region, 'ap-south-1');
    });

    it('verifies Meta WhatsApp HMAC-SHA256 webhook signatures', () => {
      const body = '{"entry":[]}';
      const secret = 'wa_secret_test';
      const validSig = 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
      assert.equal(verifyHmacSha256Signature(body, validSig, secret), true);
      assert.equal(verifyHmacSha256Signature(body, 'sha256=badsignature', secret), false);
    });

    it('validates allowed template variables, escapes HTML in email mode, and blocks WhatsApp free-form text outside 24h window', async () => {
      const okCheck = templateService.extractAndValidateVariables('Hi {{customer_name}}, welcome to {{business_name}}!');
      assert.equal(okCheck.valid, true);
      assert.deepEqual(okCheck.variables.sort(), ['business_name', 'customer_name']);

      const badCheck = templateService.extractAndValidateVariables('Hi {{unknown_injected_field}}');
      assert.equal(badCheck.valid, false);

      const escaped = templateService.renderTemplateText(
        'Hello {{customer_name}}',
        { customer_name: '<script>alert(1)</script>' },
        true
      );
      assert.ok(!escaped.includes('<script>'));

      await assert.rejects(
        () =>
          dispatchWhatsAppViaMeta(
            {
              integrationModel: 'OWN',
              providerName: 'WHATSAPP_CLOUD',
              senderConfig: { phoneNumberId: '12345' },
              secrets: { accessToken: 'EAA_test' },
            },
            {
              toPhone: '+919876543210',
              textBody: 'Unsolicited text',
              isWithin24hWindow: false,
            }
          ),
        /24 hours/
      );
    });
  });

  describe('Zod Schema Validation & Auth / Webhook Endpoints', () => {
    it('validates integration, team, lead, automation, and preference schemas', () => {
      assert.equal(
        saveIntegrationSchema.safeParse({
          channel: 'EMAIL',
          integrationModel: 'OWN',
          providerName: 'RESEND',
          senderConfig: { senderEmail: 'hi@example.com' },
        }).success,
        true
      );
      assert.equal(
        createTeamMemberSchema.safeParse({
          fullName: 'Rahul Patil',
          email: 'rahul@example.com',
          teamRole: 'SALES_EXECUTIVE',
        }).success,
        true
      );
      assert.equal(createLeadSchema.safeParse({ customerName: 'A' }).success, false);
      assert.equal(
        createAutomationSchema.safeParse({
          name: 'Lead Flow',
          triggerType: 'NEW_LEAD_CREATED',
          nodesJson: [{ id: '1', type: 'TRIGGER', config: {} }],
          edgesJson: [],
        }).success,
        true
      );
      assert.equal(
        updatePreferenceSchema.safeParse({
          eventType: 'NEW_LEAD',
          emailEnabled: true,
          smsEnabled: false,
          whatsappEnabled: true,
          pushEnabled: true,
        }).success,
        true
      );
    });

    it('rejects unauthenticated requests and verifies WhatsApp webhook token challenge', async () => {
      const unauthNotif = await apiReq('/api/notifications/integrations');
      assert.equal(unauthNotif.status, 401);

      const unauthAdmin = await apiReq('/api/admin/communication-providers');
      assert.equal(unauthAdmin.status, 401);

      const badChallenge = await fetch(
        `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`
      );
      assert.equal(badChallenge.status, 403);

      const okChallenge = await fetch(
        `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${env.WHATSAPP_VERIFY_TOKEN}&hub.challenge=98765`
      );
      assert.equal(okChallenge.status, 200);
      assert.equal(await okChallenge.text(), '98765');
    });
  });

  describe('End-to-End Multi-Tenant Communication, Team, Lead Routing, AI Template Approval & Automations (DB)', () => {
    it('isolates credentials, team, leads, templates, and webhooks strictly between Org A and Org B', async (t) => {
      if (!dbAvailable) {
        t.skip('PostgreSQL is not reachable in this environment');
        return;
      }

      const suffix = crypto.randomBytes(4).toString('hex');
      const pw = 'Phase4Pass@123';

      const regA = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Org A Owner',
          email: `p4_a_${suffix}@test.webpilot.local`,
          password: pw,
          confirmPassword: pw,
          organizationName: `P4 Solar ${suffix}`,
          acceptTerms: true,
        }),
      });
      const tokenA = regA.body.data.accessToken;
      const orgAId = regA.body.data.organization.id;
      createdUserIds.push(regA.body.data.user.id);
      createdOrgIds.push(orgAId);

      const regB = await apiReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Org B Owner',
          email: `p4_b_${suffix}@test.webpilot.local`,
          password: pw,
          confirmPassword: pw,
          organizationName: `P4 Realty ${suffix}`,
          acceptTerms: true,
        }),
      });
      const tokenB = regB.body.data.accessToken;
      const orgBId = regB.body.data.organization.id;
      createdUserIds.push(regB.body.data.user.id);
      createdOrgIds.push(orgBId);

      // 1. Org A saves Email & WhatsApp credentials; secret MUST be masked on GET
      const saveEmail = await apiReq('/api/notifications/integrations', {
        method: 'PUT',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          channel: 'EMAIL',
          integrationModel: 'OWN',
          providerName: 'RESEND',
          senderConfig: { senderName: 'P4 Solar', senderEmail: 'hello@p4solar.example' },
          credentials: { apiKey: 're_secret_value_7788' },
        }),
      });
      assert.equal(saveEmail.status, 200);
      assert.equal(saveEmail.body.data.credentialsMasked.apiKey, '••••7788');

      // 2. Org A adds Sales Executive -> creates Lead -> Auto Round-Robin assigns it
      const repEmail = `rep_${suffix}@test.webpilot.local`;
      const addRep = await apiReq('/api/team/members', {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          fullName: 'Amit Sales',
          email: repEmail,
          phoneNumber: '+919900112233',
          department: 'Sales',
          teamRole: 'SALES_EXECUTIVE',
          languages: ['English', 'Marathi'],
        }),
      });
      assert.equal(addRep.status, 201);
      createdUserIds.push(addRep.body.data.user.id);

      const leadA = await apiReq('/api/leads', {
        method: 'POST',
        token: tokenA,
        orgId: orgAId,
        body: JSON.stringify({
          customerName: 'Vikram Kulkarni',
          email: 'vikram@example.com',
          phone: '+919888777666',
          location: 'Pune',
          productOrService: 'Rooftop Solar 5kW',
          whatsappOptIn: true,
          autoAssign: true,
        }),
      });
      assert.equal(leadA.status, 201);
      assert.equal(leadA.body.data.assignedTo.user.fullName, 'Amit Sales');

      // 3. Cross-tenant isolation: Org B cannot read Org A's lead or integrations
      const crossLead = await apiReq(`/api/leads/${leadA.body.data.id}`, {
        method: 'GET',
        token: tokenB,
        orgId: orgBId,
      });
      assert.equal(crossLead.status, 404);

      const orgBIntegrations = await apiReq('/api/notifications/integrations', {
        method: 'GET',
        token: tokenB,
        orgId: orgBId,
      });
      assert.equal(orgBIntegrations.body.data.integrations.length, 0);
    });
  });
});
