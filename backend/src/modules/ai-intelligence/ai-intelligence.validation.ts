import { z } from 'zod';

export const updateAISettingsSchema = z.object({
  preferredProvider: z.enum(['auto', 'openai', 'ollama', 'deterministic']).optional(),
  modelName: z.string().min(1).max(80).optional(),
  dailyRequestLimit: z.number().int().min(1).max(10000).optional(),
  monthlyTokenLimit: z.number().int().min(1000).max(50000000).optional(),
});

export const runBehaviourAnalysisSchema = z.object({
  range: z.enum(['today', 'yesterday', '7d', '30d', '90d', 'custom']).optional().default('30d'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const generateRecommendationsSchema = z.object({
  range: z.enum(['today', 'yesterday', '7d', '30d', '90d']).optional().default('30d'),
});

export const updateRecommendationStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'APPLIED', 'DISMISSED']),
});

export const createPersonalizationRuleSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().min(2).max(500),
  targetSegment: z.enum([
    'NEW_VISITOR',
    'RETURNING_VISITOR',
    'MOBILE',
    'DESKTOP',
    'TABLET',
    'HIGH_INTENT',
    'REFERRAL',
    'LOCATION',
  ]),
  conditions: z.record(z.unknown()).optional(),
  actionType: z.enum(['CTA_OVERRIDE', 'BANNER_MESSAGE', 'CONTENT_RECOMMENDATION', 'HERO_SUBTITLE']),
  actionPayload: z.record(z.unknown()),
  relatedPage: z.string().max(300).optional(),
});

export const reviewPersonalizationRuleSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  enableImmediately: z.boolean().optional(),
});

export const togglePersonalizationRuleSchema = z.object({
  isEnabled: z.boolean(),
});

export const generateInsightsSchema = z.object({
  periodType: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional().default('WEEKLY'),
});
