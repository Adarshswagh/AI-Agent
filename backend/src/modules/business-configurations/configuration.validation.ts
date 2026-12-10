import { z } from 'zod';

export const saveConfigurationSchema = z.object({
  businessName: z.string().min(1, 'Business name is required').max(150),
  country: z.string().max(100).optional(),
  businessDescription: z.string().max(3000).optional(),
  industryId: z.string().uuid().optional().or(z.literal('')),
  subIndustry: z.string().max(150).optional(),
  businessType: z.string().max(150).optional(),
  selectedCategories: z.array(z.string()).optional(),
  extractedProducts: z.array(z.unknown()).optional(),
  extractedServices: z.array(z.unknown()).optional(),
  dynamicFieldValues: z.record(z.unknown()).optional(),
  isDraft: z.boolean().optional().default(false),
});
