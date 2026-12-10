import { Router } from 'express';
import { businessConfigurationController } from './configuration.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';
import { validate } from '../../middleware/validation.middleware';
import { saveConfigurationSchema } from './configuration.validation';

export const businessConfigurationRouter = Router();

businessConfigurationRouter.use(authenticate, requireTenant);

businessConfigurationRouter.get('/website/:websiteId', (req, res, next) =>
  businessConfigurationController.get(req, res, next)
);
businessConfigurationRouter.post('/website/:websiteId', validate(saveConfigurationSchema), (req, res, next) =>
  businessConfigurationController.save(req, res, next)
);

