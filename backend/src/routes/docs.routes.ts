import { Router, Request, Response } from 'express';

export const docsRouter = Router();

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'WebPilot AI API',
    version: '2.0.0',
    description:
      'Multi-tenant SaaS API for Website Onboarding, AI Industry Detection, Dynamic Business Configuration, Tracking SDK Telemetry & Analytics.',
  },
  servers: [
    { url: '/', description: 'Current Server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    parameters: {
      tenantHeader: {
        name: 'x-organization-id',
        in: 'header',
        required: false,
        description: 'Active organization workspace ID',
        schema: { type: 'string', format: 'uuid' },
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Health & dependency status', tags: ['System'], responses: { 200: { description: 'Healthy' } } },
    },
    '/sdk.js': {
      get: { summary: 'Compiled browser Tracking SDK bundle', tags: ['Tracking SDK'], responses: { 200: { description: 'JavaScript bundle' } } },
    },
    '/api/auth/register': {
      post: { summary: 'Register user and create organization workspace', tags: ['Auth'], responses: { 201: { description: 'Registered' } } },
    },
    '/api/auth/login': {
      post: { summary: 'Authenticate user and issue JWT + HTTP-only refresh cookie', tags: ['Auth'], responses: { 200: { description: 'Authenticated' } } },
    },
    '/api/auth/refresh': {
      post: { summary: 'Rotate refresh token and issue new access JWT', tags: ['Auth'], responses: { 200: { description: 'Refreshed' } } },
    },
    '/api/auth/logout': {
      post: { summary: 'Revoke refresh token and clear cookie', tags: ['Auth'], responses: { 200: { description: 'Logged out' } } },
    },
    '/api/auth/forgot-password': {
      post: { summary: 'Initiate password reset token', tags: ['Auth'], responses: { 200: { description: 'Token issued' } } },
    },
    '/api/auth/reset-password': {
      post: { summary: 'Reset password using valid token', tags: ['Auth'], responses: { 200: { description: 'Password reset' } } },
    },
    '/api/auth/verify-email': {
      post: { summary: 'Verify user email with token', tags: ['Auth'], responses: { 200: { description: 'Verified' } } },
    },
    '/api/organizations': {
      get: { summary: 'List user organizations', tags: ['Organizations'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Create organization', tags: ['Organizations'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/websites': {
      get: { summary: 'List tenant websites (supports search, filter, sort, pagination)', tags: ['Websites'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Register website and generate trackingSiteId', tags: ['Websites'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/websites/{id}': {
      get: { summary: 'Get website detail', tags: ['Websites'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      patch: { summary: 'Update website details', tags: ['Websites'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Updated' } } },
      delete: { summary: 'Delete website', tags: ['Websites'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Deleted' } } },
    },
    '/api/scanner/{websiteId}/start': {
      post: { summary: 'Enqueue background website scan + AI classification job', tags: ['Scanner'], security: [{ bearerAuth: [] }], responses: { 202: { description: 'Queued' } } },
    },
    '/api/scanner/{websiteId}/status': {
      get: { summary: 'Poll live website scan status & crawled summary', tags: ['Scanner'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/scanner/{websiteId}/retry': {
      post: { summary: 'Retry a failed scan', tags: ['Scanner'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Re-queued' } } },
    },
    '/api/industries': {
      get: { summary: 'List supported & AI-discovered industries', tags: ['Industries'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/business-fields/website/{websiteId}': {
      get: { summary: 'Get active industry + custom dynamic fields and saved values', tags: ['Dynamic Fields'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Add custom dynamic field for website', tags: ['Dynamic Fields'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/business-configurations/website/{websiteId}': {
      get: { summary: 'Get website business configuration', tags: ['Configuration'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Validate required fields and save business configuration', tags: ['Configuration'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Saved' } } },
    },
    '/api/v1/tracking/collect': {
      post: { summary: 'Public rate-limited single-event ingestion endpoint', tags: ['Tracking'], responses: { 200: { description: 'Accepted' } } },
    },
    '/api/v1/tracking/batch': {
      post: { summary: 'Public rate-limited batch event ingestion endpoint', tags: ['Tracking'], responses: { 200: { description: 'Accepted' } } },
    },
    '/api/v1/tracking/session/start': {
      post: { summary: 'Public session initialization endpoint', tags: ['Tracking'], responses: { 200: { description: 'Started' } } },
    },
    '/api/v1/tracking/session/end': {
      post: { summary: 'Public session completion endpoint', tags: ['Tracking'], responses: { 200: { description: 'Ended' } } },
    },
    '/api/v1/tracking/status': {
      get: { summary: 'Verify real SDK telemetry installation status (Tenant Auth)', tags: ['Tracking'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/overview': {
      get: { summary: 'Visitors, sessions, pageviews, bounce rate & duration', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/timeseries': {
      get: { summary: 'Deduplicated daily/hourly visitor & pageview timeseries', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/sources': {
      get: { summary: 'Traffic sources & source-level bounce rate', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/pages': {
      get: { summary: 'Per-page views, unique visitors, entries/exits, avg duration & bounce rate', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/environment': {
      get: { summary: 'Device, browser & operating system breakdown', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/visitors': {
      get: { summary: 'Per-visitor profiles with sessions & clickstream', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/visitors/{visitorId}': {
      delete: { summary: 'DPDP right-to-erasure deletion for a visitor record', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Deleted' } } },
    },
    '/api/analytics/conversions': {
      get: { summary: 'List configured conversion event goals', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Configure custom conversion event goal', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Saved' } } },
    },
    '/api/ai-intelligence/usage': {
      get: { summary: 'Get AI provider runtime status, quota settings & token usage logs', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/ai-intelligence/settings': {
      put: { summary: 'Update workspace AI provider, model & usage limits (Owner/Admin)', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Updated' } } },
    },
    '/api/ai-intelligence/business-context/{websiteId}/analyze': {
      post: { summary: 'Generate structured Business Context & industry KPIs via AI', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Generated' } } },
    },
    '/api/ai-intelligence/behaviour/{websiteId}/analyze': {
      post: { summary: 'Run AI visitor behaviour analysis over real Phase 2 telemetry', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Analyzed' } } },
    },
    '/api/ai-intelligence/recommendations/{websiteId}/generate': {
      post: { summary: 'Generate data-supported CRO, CTA & content recommendations', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Generated' } } },
    },
    '/api/ai-intelligence/personalization/{websiteId}/suggest': {
      post: { summary: 'Suggest privacy-safe personalization rules (starts PENDING_REVIEW)', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Suggested' } } },
    },
    '/api/ai-intelligence/personalization/rules/{id}/review': {
      post: { summary: 'Approve or reject personalization rule (Owner/Admin)', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Reviewed' } } },
    },
    '/api/ai-intelligence/insights/{websiteId}/generate': {
      post: { summary: 'Generate Daily/Weekly/Monthly Business Insights & action plans', tags: ['AI Intelligence'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/notifications/integrations': {
      get: { summary: 'List masked channel integrations (Model A & Model B)', tags: ['Notification Center'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      put: { summary: 'Configure encrypted Email/WhatsApp/SMS/Push channel', tags: ['Notification Center'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'Saved' } } },
    },
    '/api/notifications/templates': {
      get: { summary: 'List channel notification templates', tags: ['Notification Center'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Create notification template with variable safety check', tags: ['Notification Center'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/notifications/templates/ai-generate': {
      post: { summary: 'Generate draft template using Phase 3 AI engine (requires human approval)', tags: ['Notification Center'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created PENDING_REVIEW' } } },
    },
    '/api/team/members': {
      get: { summary: 'List tenant team members & workload', tags: ['Team & RBAC'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Add or invite team member with role & department', tags: ['Team & RBAC'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Added' } } },
    },
    '/api/leads': {
      get: { summary: 'List tenant leads with assignment history', tags: ['Lead Assignment'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Create lead & trigger Round-Robin / Smart assignment + automations', tags: ['Lead Assignment'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/notifications/automations': {
      get: { summary: 'List notification workflow automations', tags: ['Automation'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Create Trigger -> Condition -> Delay -> Action workflow', tags: ['Automation'], security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/notifications/analytics': {
      get: { summary: 'Real channel, provider & automation delivery analytics', tags: ['Notification Analytics'], security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/webhooks/whatsapp': {
      get: { summary: 'Meta WhatsApp Webhook challenge verification', tags: ['Webhooks'], responses: { 200: { description: 'Verified' } } },
      post: { summary: 'Meta WhatsApp incoming messages & delivery status webhook (HMAC verified)', tags: ['Webhooks'], responses: { 200: { description: 'Processed' } } },
    },
  },
};

docsRouter.get('/openapi.json', (_req: Request, res: Response) => {
  res.status(200).json(openApiSpec);
});

docsRouter.get('/docs', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>WebPilot AI API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui' });
    };
  </script>
</body>
</html>`);
});
