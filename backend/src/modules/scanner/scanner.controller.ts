import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/database';
import { enqueueScan } from '../../queues/scan.queue';
import { ScanStatus } from '@prisma/client';

export class ScannerController {
  async triggerScan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);

      const website = await prisma.website.findFirst({
        where: { id: websiteId, organizationId: req.tenant!.id },
      });

      if (!website) {
        res.status(404).json({ success: false, error: { message: 'Website not found in your organization.' } });
        return;
      }

      await prisma.website.update({
        where: { id: websiteId },
        data: { scanStatus: ScanStatus.QUEUED },
      });

      const jobData = { websiteId, organizationId: req.tenant!.id };
      await enqueueScan(jobData);

      res.status(202).json({
        success: true,
        message: 'Website scanning job queued successfully.',
        data: {
          websiteId,
          status: ScanStatus.QUEUED,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getScanStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const websiteId = String(req.params.websiteId);

      const website = await prisma.website.findFirst({
        where: { id: websiteId, organizationId: req.tenant!.id },
        include: {
          scans: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          businessProfile: {
            include: { industry: true },
          },
        },
      });

      if (!website) {
        res.status(404).json({ success: false, error: { message: 'Website not found.' } });
        return;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const typedWebsite = website as any;
      const latestScan = typedWebsite.scans?.[0] || null;

      res.status(200).json({
        success: true,
        data: {
          websiteId: website.id,
          scanStatus: website.scanStatus,
          isConfigured: website.isConfigured,
          latestScan: latestScan
            ? {
                id: latestScan.id,
                status: latestScan.status,
                title: latestScan.title,
                metaDescription: latestScan.metaDescription,
                language: latestScan.language,
                pagesCrawled: latestScan.pagesCrawled,
                structuredData: latestScan.structuredData,
                errorMessage: latestScan.errorMessage,
                startedAt: latestScan.startedAt,
                completedAt: latestScan.completedAt,
              }
            : null,
          businessProfile: typedWebsite.businessProfile || null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const scannerController = new ScannerController();
