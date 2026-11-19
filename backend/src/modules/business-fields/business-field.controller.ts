import { Request, Response, NextFunction } from 'express';
import { businessFieldService } from './business-field.service';

export class BusinessFieldController {
  async getForWebsite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);
      const fields = await businessFieldService.getFieldsForWebsite(websiteId, req.tenant!.id);
      res.status(200).json({ success: true, data: fields });
    } catch (error) {
      next(error);
    }
  }

  async addCustomField(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);
      const field = await businessFieldService.addCustomField(websiteId, req.tenant!.id, req.body);
      res.status(201).json({ success: true, message: 'Custom field added.', data: field });
    } catch (error) {
      next(error);
    }
  }

  async updateField(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fieldId = String(req.params.fieldId);
      const field = await businessFieldService.updateFieldDefinition(fieldId, req.tenant!.id, req.body);
      res.status(200).json({ success: true, message: 'Field updated.', data: field });
    } catch (error) {
      next(error);
    }
  }

  async deleteField(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fieldId = String(req.params.fieldId);
      await businessFieldService.deleteFieldDefinition(fieldId, req.tenant!.id);
      res.status(200).json({ success: true, message: 'Field removed.' });
    } catch (error) {
      next(error);
    }
  }

  async saveValues(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);
      await businessFieldService.saveFieldValues(websiteId, req.tenant!.id, req.body.values || {});
      res.status(200).json({ success: true, message: 'Business field values saved successfully.' });
    } catch (error) {
      next(error);
    }
  }
}

export const businessFieldController = new BusinessFieldController();
