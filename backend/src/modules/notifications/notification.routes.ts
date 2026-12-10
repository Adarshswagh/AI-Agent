import { Router } from 'express';
import { Role } from '@prisma/client';
import { notificationController } from './notification.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant, requireRole } from '../../middleware/tenant.middleware';

export const notificationRouter = Router();
export const teamRouter = Router();
export const leadRouter = Router();
export const webhookRouter = Router();

// All tenant APIs enforce JWT authentication & organization isolation
notificationRouter.use(authenticate, requireTenant);
teamRouter.use(authenticate, requireTenant);
leadRouter.use(authenticate, requireTenant);

// ---- Notification Center Routes (/api/notifications) ----
notificationRouter.get('/integrations', (req, res, next) =>
  notificationController.getIntegrations(req, res, next)
);
notificationRouter.put(
  '/integrations',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.saveIntegration(req, res, next)
);
notificationRouter.post(
  '/integrations/:channel/test',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.testIntegration(req, res, next)
);
notificationRouter.post(
  '/integrations/whatsapp/sync-templates',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.syncWhatsAppTemplates(req, res, next)
);

notificationRouter.get('/templates', (req, res, next) => notificationController.listTemplates(req, res, next));
notificationRouter.post('/templates', (req, res, next) => notificationController.createTemplate(req, res, next));
notificationRouter.patch('/templates/:id', (req, res, next) =>
  notificationController.updateTemplate(req, res, next)
);
notificationRouter.post('/templates/:id/duplicate', (req, res, next) =>
  notificationController.duplicateTemplate(req, res, next)
);
notificationRouter.delete('/templates/:id', (req, res, next) =>
  notificationController.deleteTemplate(req, res, next)
);
notificationRouter.post('/templates/:id/preview', (req, res, next) =>
  notificationController.previewTemplate(req, res, next)
);
notificationRouter.post('/templates/ai-generate', (req, res, next) =>
  notificationController.generateAITemplate(req, res, next)
);
notificationRouter.post(
  '/templates/:id/approve',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.approveTemplate(req, res, next)
);

notificationRouter.post('/send', (req, res, next) => notificationController.sendNotification(req, res, next));
notificationRouter.get('/whatsapp/conversations', (req, res, next) =>
  notificationController.listWhatsAppConversations(req, res, next)
);

notificationRouter.post('/push/subscribe', (req, res, next) =>
  notificationController.subscribePush(req, res, next)
);
notificationRouter.delete('/push/subscribe', (req, res, next) =>
  notificationController.unsubscribePush(req, res, next)
);
notificationRouter.get('/push/my', (req, res, next) => notificationController.listPushDevices(req, res, next));

notificationRouter.get('/automations', (req, res, next) =>
  notificationController.listAutomations(req, res, next)
);
notificationRouter.post('/automations', (req, res, next) =>
  notificationController.createAutomation(req, res, next)
);
notificationRouter.patch('/automations/:id', (req, res, next) =>
  notificationController.updateAutomation(req, res, next)
);
notificationRouter.post('/automations/:id/duplicate', (req, res, next) =>
  notificationController.duplicateAutomation(req, res, next)
);
notificationRouter.delete('/automations/:id', (req, res, next) =>
  notificationController.deleteAutomation(req, res, next)
);
notificationRouter.get('/automations/runs', (req, res, next) =>
  notificationController.listAutomationRuns(req, res, next)
);

notificationRouter.get('/preferences', (req, res, next) =>
  notificationController.getPreferences(req, res, next)
);
notificationRouter.put('/preferences', (req, res, next) =>
  notificationController.updatePreference(req, res, next)
);

notificationRouter.get('/logs', (req, res, next) => notificationController.listLogs(req, res, next));
notificationRouter.get('/analytics', (req, res, next) => notificationController.getAnalytics(req, res, next));

// ---- Team Management Routes (/api/team) ----
teamRouter.get('/members', (req, res, next) => notificationController.listTeamMembers(req, res, next));
teamRouter.post(
  '/members',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.addTeamMember(req, res, next)
);
teamRouter.patch(
  '/members/:id',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.updateTeamMember(req, res, next)
);
teamRouter.get('/activity', (req, res, next) => notificationController.getTeamActivity(req, res, next));

// ---- Leads & Assignment Engine Routes (/api/leads) ----
leadRouter.get('/', (req, res, next) => notificationController.listLeads(req, res, next));
leadRouter.get('/alerts/unassigned', (req, res, next) =>
  notificationController.getUnassignedAlerts(req, res, next)
);
leadRouter.get('/rules', (req, res, next) => notificationController.listAssignmentRules(req, res, next));
leadRouter.post(
  '/rules',
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => notificationController.createAssignmentRule(req, res, next)
);
leadRouter.post('/', (req, res, next) => notificationController.createLead(req, res, next));
leadRouter.get('/:id', (req, res, next) => notificationController.getLeadDetails(req, res, next));
leadRouter.post('/:id/assign', (req, res, next) => notificationController.assignLead(req, res, next));
leadRouter.patch('/:id/status', (req, res, next) => notificationController.updateLeadStatus(req, res, next));

// ---- Public Signature-Verified Webhooks (/api/webhooks) ----
webhookRouter.get('/whatsapp', (req, res) => notificationController.verifyWhatsAppWebhook(req, res));
webhookRouter.post('/whatsapp', (req, res, next) =>
  notificationController.receiveWhatsAppWebhook(req, res, next)
);
webhookRouter.post('/:channel', (req, res, next) =>
  notificationController.receiveDeliveryWebhook(req, res, next)
);
