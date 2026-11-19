import { Router } from 'express';
import { industryController } from './industry.controller';
import { authenticate } from '../../middleware/auth.middleware';

export const industryRouter = Router();

industryRouter.use(authenticate);

industryRouter.get('/', (req, res, next) => industryController.list(req, res, next));
industryRouter.get('/:slug', (req, res, next) => industryController.getBySlug(req, res, next));

