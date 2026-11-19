import { prisma } from '../../config/database';

export interface BusinessConfigDTO {
  businessName: string;
  country?: string;
  businessDescription?: string;
  industryId?: string;
  subIndustry?: string;
  businessType?: string;
  selectedCategories?: string[];
  extractedProducts?: unknown[];
  extractedServices?: unknown[];
  dynamicFieldValues?: Record<string, unknown>;
  isDraft?: boolean;
}

export class BusinessConfigurationService {
  async getConfiguration(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: {
          include: { industry: true },
        },
        fieldValues: {
          include: { fieldDefinition: true },
        },
      },
    });

    if (!website) {
      throw new Error('Website not found.');
    }

    return {
      website: {
        id: website.id,
        name: website.name,
        url: website.url,
        businessName: website.businessName,
        country: website.country,
        description: website.description,
        isConfigured: website.isConfigured,
      },
      profile: website.businessProfile,
      fieldValues: website.fieldValues,
    };
  }

  async saveConfiguration(websiteId: string, organizationId: string, data: BusinessConfigDTO) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: { businessProfile: true },
    });

    if (!website) {
      throw new Error('Website not found.');
    }

    const isComplete = !data.isDraft;

    return prisma.$transaction(async (tx) => {
      // 1. Update basic website information
      await tx.website.update({
        where: { id: websiteId },
        data: {
          businessName: data.businessName || website.businessName,
          country: data.country || website.country,
          description: data.businessDescription || website.description,
          isConfigured: isComplete ? true : website.isConfigured,
        },
      });

      // 2. Upsert business profile
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const categoriesJson = (data.selectedCategories || []) as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const productsJson = (data.extractedProducts || []) as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const servicesJson = (data.extractedServices || []) as any;

      await tx.businessProfile.upsert({
        where: { websiteId },
        update: {
          industryId: data.industryId || undefined,
          subIndustry: data.subIndustry,
          businessType: data.businessType,
          businessDescription: data.businessDescription,
          selectedCategories: categoriesJson,
          extractedProducts: productsJson,
          extractedServices: servicesJson,
          isReviewed: true,
        },
        create: {
          websiteId,
          industryId: data.industryId || null,
          subIndustry: data.subIndustry,
          businessType: data.businessType,
          businessDescription: data.businessDescription,
          selectedCategories: categoriesJson,
          extractedProducts: productsJson,
          extractedServices: servicesJson,
          isReviewed: true,
        },
      });

      // 3. Save dynamic field values if provided
      if (data.dynamicFieldValues) {
        for (const [key, val] of Object.entries(data.dynamicFieldValues)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const jsonVal = (val === undefined ? null : val) as any;
          await tx.businessFieldValue.upsert({
            where: {
              websiteId_fieldKey: {
                websiteId,
                fieldKey: key,
              },
            },
            update: { value: jsonVal },
            create: {
              websiteId,
              fieldKey: key,
              value: jsonVal,
            },
          });
        }
      }

      return {
        success: true,
        isConfigured: isComplete,
        message: isComplete
          ? 'Business configuration saved and finalized successfully.'
          : 'Business configuration draft saved.',
      };
    });
  }
}

export const businessConfigurationService = new BusinessConfigurationService();

