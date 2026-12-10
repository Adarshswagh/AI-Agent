import { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service';
import { adminCommunicationService } from './admin-communication.service';
import { z } from 'zod';

const sharedProviderSchema = z.object({
  channel: z.enum(['EMAIL', 'WHATSAPP', 'SMS', 'PUSH']),
  providerName: z.string().min(2).max(60),
  displayName: z.string().min(2).max(120),
  senderConfig: z.record(z.unknown()).optional(),
  credentials: z.record(z.unknown()).optional(),
  dailyQuotaLimit: z.number().int().min(1).max(1000000).optional(),
  monthlyQuotaLimit: z.number().int().min(1).max(10000000).optional(),
  isActive: z.boolean().optional(),
});

export class AdminController {
  async getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getPlatformOverview();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getAllUsers();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getOrganizations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getAllOrganizations();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getWebsites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getAllWebsites();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async getScans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getGlobalScanLogs();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const data = await adminService.updateUser(id, req.body);
      res.status(200).json({ success: true, message: 'User updated successfully', data });
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const callerId = req.user?.id;
      await adminService.deleteUser(id, callerId);
      res.status(200).json({ success: true, message: 'User deleted from database successfully' });
    } catch (error) {
      next(error);
    }
  }

  async updateOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const data = await adminService.updateOrganization(id, req.body);
      res.status(200).json({ success: true, message: 'Organization updated successfully', data });
    } catch (error) {
      next(error);
    }
  }

  async deleteOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await adminService.deleteOrganization(id);
      res.status(200).json({ success: true, message: 'Organization and associated assets deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async updateWebsite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const data = await adminService.updateWebsite(id, req.body);
      res.status(200).json({ success: true, message: 'Website updated successfully', data });
    } catch (error) {
      next(error);
    }
  }

  async deleteWebsite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await adminService.deleteWebsite(id);
      res.status(200).json({ success: true, message: 'Website and scans deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async deleteScan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await adminService.deleteScan(id);
      res.status(200).json({ success: true, message: 'Scan record deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async listSharedProviders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminCommunicationService.listSharedProviders();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async upsertSharedProvider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = sharedProviderSchema.parse(req.body);
      const data = await adminCommunicationService.upsertSharedProvider(body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();

