import { Router } from 'express';
import { scannerController } from './scanner.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';

export const scannerRouter = Router();

scannerRouter.use(authenticate, requireTenant);

scannerRouter.post('/:websiteId/scan', (req, res, next) => scannerController.triggerScan(req, res, next));
scannerRouter.post('/:websiteId/retry', (req, res, next) => scannerController.triggerScan(req, res, next));
scannerRouter.get('/:websiteId/status', (req, res, next) => scannerController.getScanStatus(req, res, next));

