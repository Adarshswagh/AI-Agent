import { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service';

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
}

export const adminController = new AdminController();

