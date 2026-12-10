import crypto from 'crypto';
import { prisma } from '../../config/database';
import { ScanStatus, Prisma } from '@prisma/client';

export interface CreateWebsiteDTO {
  url: string;
  name: string;
  businessName?: string;
  country?: string;
  description?: string;
}

export interface WebsiteQueryOptions {
  search?: string;
  scanStatus?: ScanStatus;
  isConfigured?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export class WebsiteService {
  private normalizeUrl(inputUrl: string): { normalizedUrl: string; domain: string } {
    let formatted = inputUrl.trim();
    if (!/^https?:\/\//i.test(formatted)) {
      formatted = `https://${formatted}`;
    }

    const parsed = new URL(formatted);
    const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return {
      normalizedUrl: parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname),
      domain,
    };
  }

  async getWebsites(organizationId: string, options: WebsiteQueryOptions = {}) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.WebsiteWhereInput = {
      organizationId,
    };

    if (options.search) {
      where.OR = [
        { name: { contains: options.search, mode: 'insensitive' } },
        { url: { contains: options.search, mode: 'insensitive' } },
        { businessName: { contains: options.search, mode: 'insensitive' } },
      ];
    }

    if (options.scanStatus) {
      where.scanStatus = options.scanStatus;
    }

    if (options.isConfigured !== undefined) {
      where.isConfigured = options.isConfigured;
    }

    const allowedSortFields = ['createdAt', 'updatedAt', 'name', 'domain', 'scanStatus'] as const;
    const sortBy = allowedSortFields.includes(options.sortBy as (typeof allowedSortFields)[number])
      ? (options.sortBy as string)
      : 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, websites] = await Promise.all([
      prisma.website.count({ where }),
      prisma.website.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortBy]: sortOrder,
        },
        include: {
          businessProfile: {
            include: {
              industry: true,
            },
          },
          _count: {
            select: {
              scans: true,
              fieldValues: true,
            },
          },
        },
      }),
    ]);

    return {
      websites,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getWebsiteById(organizationId: string, websiteId: string) {
    const website = await prisma.website.findFirst({
      where: {
        id: websiteId,
        organizationId,
      },
      include: {
        businessProfile: {
          include: {
            industry: true,
          },
        },
        scans: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        fieldValues: {
          include: {
            fieldDefinition: true,
          },
        },
      },
    });

    if (!website) {
      throw new Error('Website not found or does not belong to your organization.');
    }

    return website;
  }

  async createWebsite(organizationId: string, data: CreateWebsiteDTO) {
    const { normalizedUrl, domain } = this.normalizeUrl(data.url);

    // Check if website already registered in this organization
    const existing = await prisma.website.findFirst({
      where: {
        organizationId,
        domain,
      },
    });

    if (existing) {
      throw new Error(`A website for domain '${domain}' is already registered in this organization.`);
    }

    const trackingSiteId = `wp_${crypto.randomBytes(8).toString('hex')}`;

    return prisma.website.create({
      data: {
        organizationId,
        url: normalizedUrl,
        domain,
        name: data.name || domain,
        businessName: data.businessName || data.name,
        country: data.country,
        description: data.description,
        trackingSiteId,
        scanStatus: ScanStatus.PENDING,
      },
    });
  }

  async updateWebsite(
    organizationId: string,
    websiteId: string,
    data: Partial<CreateWebsiteDTO> & { isConfigured?: boolean }
  ) {
    await this.getWebsiteById(organizationId, websiteId);

    return prisma.website.update({
      where: { id: websiteId },
      data: {
        name: data.name,
        businessName: data.businessName,
        country: data.country,
        description: data.description,
        isConfigured: data.isConfigured,
      },
    });
  }

  async deleteWebsite(organizationId: string, websiteId: string) {
    await this.getWebsiteById(organizationId, websiteId);

    return prisma.website.delete({
      where: { id: websiteId },
    });
  }

  async getDashboardStats(organizationId: string) {
    const [totalWebsites, completedScans, pendingScans, failedScans, configuredBusinesses, recentWebsites] =
      await Promise.all([
        prisma.website.count({ where: { organizationId } }),
        prisma.website.count({ where: { organizationId, scanStatus: ScanStatus.COMPLETED } }),
        prisma.website.count({
          where: {
            organizationId,
            scanStatus: { in: [ScanStatus.PENDING, ScanStatus.QUEUED, ScanStatus.SCANNING, ScanStatus.ANALYZING] },
          },
        }),
        prisma.website.count({ where: { organizationId, scanStatus: ScanStatus.FAILED } }),
        prisma.website.count({ where: { organizationId, isConfigured: true } }),
        prisma.website.findMany({
          where: { organizationId },
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            businessProfile: {
              include: { industry: true },
            },
          },
        }),
      ]);

    return {
      totalWebsites,
      completedScans,
      pendingScans,
      failedScans,
      configuredBusinesses,
      recentWebsites,
    };
  }
}

export const websiteService = new WebsiteService();

