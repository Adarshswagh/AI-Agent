import { Request, Response, NextFunction } from 'express';
import { industryService } from './industry.service';

export class IndustryController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const industries = await industryService.getAllIndustries();
      res.status(200).json({ success: true, data: industries });
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = String(req.params.slug);
      const industry = await industryService.getIndustryBySlug(slug);
      res.status(200).json({ success: true, data: industry });
    } catch (error) {
      next(error);
    }
  }
}

export const industryController = new IndustryController();
