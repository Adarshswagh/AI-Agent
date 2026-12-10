import { Router } from 'express';
import { websiteController } from './website.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';
import { validate } from '../../middleware/validation.middleware';
import { createWebsiteSchema, updateWebsiteSchema } from './website.validation';

export const websiteRouter = Router();

websiteRouter.use(authenticate, requireTenant);

websiteRouter.get('/', (req, res, next) => websiteController.list(req, res, next));
websiteRouter.get('/stats', (req, res, next) => websiteController.getDashboardStats(req, res, next));
websiteRouter.get('/:id', (req, res, next) => websiteController.getById(req, res, next));
websiteRouter.post('/', validate(createWebsiteSchema), (req, res, next) => websiteController.create(req, res, next));
websiteRouter.patch('/:id', validate(updateWebsiteSchema), (req, res, next) => websiteController.update(req, res, next));
websiteRouter.delete('/:id', (req, res, next) => websiteController.delete(req, res, next));

