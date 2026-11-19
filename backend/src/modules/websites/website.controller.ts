import { Request, Response, NextFunction } from 'express';
import { websiteService } from './website.service';
import { ScanStatus } from '@prisma/client';

export class WebsiteController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { search, scanStatus, isConfigured, page, limit, sortBy, sortOrder } = req.query;

      const result = await websiteService.getWebsites(req.tenant!.id, {
        search: search as string,
        scanStatus: scanStatus as ScanStatus,
        isConfigured: isConfigured !== undefined ? isConfigured === 'true' : undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 10,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });

      res.status(200).json({ success: true, data: result.websites, pagination: result.pagination });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const website = await websiteService.getWebsiteById(req.tenant!.id, id);
      res.status(200).json({ success: true, data: website });
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const website = await websiteService.createWebsite(req.tenant!.id, req.body);
      res.status(201).json({
        success: true,
        message: 'Website registered successfully.',
        data: website,
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const website = await websiteService.updateWebsite(req.tenant!.id, id, req.body);
      res.status(200).json({
        success: true,
        message: 'Website updated successfully.',
        data: website,
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await websiteService.deleteWebsite(req.tenant!.id, id);
      res.status(200).json({
        success: true,
        message: 'Website deleted successfully.',
      });
    } catch (error) {
      next(error);
    }
  }

  async getDashboardStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await websiteService.getDashboardStats(req.tenant!.id);
      res.status(200).json({ success: true, data: stats });
    } catch (error) {
      next(error);
    }
  }
}

export const websiteController = new WebsiteController();
