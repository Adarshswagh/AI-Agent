import { Router } from 'express';
import { organizationController } from './organization.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant, requireRole } from '../../middleware/tenant.middleware';
import { Role } from '@prisma/client';

export const organizationRouter = Router();

organizationRouter.use(authenticate);

organizationRouter.get('/', (req, res, next) => organizationController.list(req, res, next));
organizationRouter.post('/', (req, res, next) => organizationController.create(req, res, next));

// Tenant-scoped routes
organizationRouter.get('/current', requireTenant, (req, res, next) =>
  organizationController.getCurrent(req, res, next)
);
organizationRouter.patch(
  '/current',
  requireTenant,
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => organizationController.update(req, res, next)
);
organizationRouter.post(
  '/current/members',
  requireTenant,
  requireRole(Role.OWNER, Role.ADMIN),
  (req, res, next) => organizationController.addMember(req, res, next)
);

