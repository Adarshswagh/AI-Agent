import { Request, Response, NextFunction } from 'express';
import { organizationService } from './organization.service';

export class OrganizationController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgs = await organizationService.getUserOrganizations(req.user!.id);
      res.status(200).json({ success: true, data: orgs });
    } catch (error) {
      next(error);
    }
  }

  async getCurrent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await organizationService.getOrganizationById(req.tenant!.id, req.user!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name } = req.body;
      if (!name) {
        res.status(400).json({ success: false, error: { message: 'Organization name is required.' } });
        return;
      }
      const org = await organizationService.createOrganization(req.user!.id, name);
      res.status(201).json({ success: true, message: 'Organization created.', data: org });
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const org = await organizationService.updateOrganization(req.tenant!.id, req.body);
      res.status(200).json({ success: true, message: 'Organization updated.', data: org });
    } catch (error) {
      next(error);
    }
  }

  async addMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, role } = req.body;
      const member = await organizationService.addMember(req.tenant!.id, email, role);
      res.status(201).json({ success: true, message: 'Member added.', data: member });
    } catch (error) {
      next(error);
    }
  }
}

export const organizationController = new OrganizationController();

