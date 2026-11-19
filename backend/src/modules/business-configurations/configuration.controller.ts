import { Request, Response, NextFunction } from 'express';
import { businessConfigurationService } from './configuration.service';

export class BusinessConfigurationController {
  async get(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);
      const config = await businessConfigurationService.getConfiguration(websiteId, req.tenant!.id);
      res.status(200).json({ success: true, data: config });
    } catch (error) {
      next(error);
    }
  }

  async save(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);
      const result = await businessConfigurationService.saveConfiguration(websiteId, req.tenant!.id, req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const businessConfigurationController = new BusinessConfigurationController();
