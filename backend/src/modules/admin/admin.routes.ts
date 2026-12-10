import { Router } from 'express';
import { adminController } from './admin.controller';
import { authenticate, requireSuperAdmin } from '../../middleware/auth.middleware';

export const adminRouter = Router();

// Protect all admin endpoints with both authentication and requireSuperAdmin check
adminRouter.use(authenticate, requireSuperAdmin);

adminRouter.get('/overview', (req, res, next) => adminController.getOverview(req, res, next));
adminRouter.get('/users', (req, res, next) => adminController.getUsers(req, res, next));
adminRouter.put('/users/:id', (req, res, next) => adminController.updateUser(req, res, next));
adminRouter.delete('/users/:id', (req, res, next) => adminController.deleteUser(req, res, next));

adminRouter.get('/organizations', (req, res, next) => adminController.getOrganizations(req, res, next));
adminRouter.put('/organizations/:id', (req, res, next) => adminController.updateOrganization(req, res, next));
adminRouter.delete('/organizations/:id', (req, res, next) => adminController.deleteOrganization(req, res, next));

adminRouter.get('/websites', (req, res, next) => adminController.getWebsites(req, res, next));
adminRouter.put('/websites/:id', (req, res, next) => adminController.updateWebsite(req, res, next));
adminRouter.delete('/websites/:id', (req, res, next) => adminController.deleteWebsite(req, res, next));

adminRouter.get('/scans', (req, res, next) => adminController.getScans(req, res, next));
adminRouter.delete('/scans/:id', (req, res, next) => adminController.deleteScan(req, res, next));

adminRouter.get('/communication-providers', (req, res, next) =>
  adminController.listSharedProviders(req, res, next)
);
adminRouter.put('/communication-providers', (req, res, next) =>
  adminController.upsertSharedProvider(req, res, next)
);

