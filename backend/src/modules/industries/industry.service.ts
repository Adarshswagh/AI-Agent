import { prisma } from '../../config/database';

export class IndustryService {
  async getAllIndustries() {
    return prisma.industry.findMany({
      orderBy: { name: 'asc' },
      include: {
        categories: {
          orderBy: { name: 'asc' },
        },
        defaultFields: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
  }

  async getIndustryBySlug(slug: string) {
    const industry = await prisma.industry.findUnique({
      where: { slug },
      include: {
        categories: true,
        defaultFields: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });

    if (!industry) {
      throw new Error(`Industry with slug '${slug}' not found.`);
    }

    return industry;
  }
}

export const industryService = new IndustryService();

