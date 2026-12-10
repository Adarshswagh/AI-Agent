import { z } from 'zod';

export const createWebsiteSchema = z.object({
  url: z
    .string()
    .min(3, 'Website URL is required')
    .max(500)
    .refine(
      (val) => {
        try {
          const formatted = /^https?:\/\//i.test(val.trim()) ? val.trim() : `https://${val.trim()}`;
          const parsed = new URL(formatted);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Please enter a valid HTTP or HTTPS website URL.' }
    ),
  name: z.string().min(1).max(120).optional(),
  businessName: z.string().max(150).optional(),
  country: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
});

export const updateWebsiteSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  businessName: z.string().max(150).optional(),
  country: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  isConfigured: z.boolean().optional(),
});
