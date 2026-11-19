import { Router } from 'express';
import { businessFieldController } from './business-field.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';

export const businessFieldRouter = Router();

businessFieldRouter.use(authenticate, requireTenant);

businessFieldRouter.get('/website/:websiteId', (req, res, next) =>
  businessFieldController.getForWebsite(req, res, next)
);
businessFieldRouter.post('/website/:websiteId/custom', (req, res, next) =>
  businessFieldController.addCustomField(req, res, next)
);
businessFieldRouter.post('/website/:websiteId/values', (req, res, next) =>
  businessFieldController.saveValues(req, res, next)
);
businessFieldRouter.patch('/:fieldId', (req, res, next) => businessFieldController.updateField(req, res, next));
businessFieldRouter.delete('/:fieldId', (req, res, next) => businessFieldController.deleteField(req, res, next));

