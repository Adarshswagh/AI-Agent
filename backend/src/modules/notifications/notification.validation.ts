import { z } from 'zod';

export const saveIntegrationSchema = z.object({
  channel: z.enum(['EMAIL', 'WHATSAPP', 'SMS', 'PUSH']),
  integrationModel: z.enum(['OWN', 'SHARED']).default('OWN'),
  providerName: z.string().min(2).max(60),
  senderConfig: z.record(z.unknown()).optional(),
  credentials: z.record(z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

export const createTeamMemberSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(100).optional(),
  phoneNumber: z.string().max(30).optional(),
  department: z.string().max(80).optional(),
  designation: z.string().max(80).optional(),
  teamRole: z
    .enum([
      'BUSINESS_OWNER',
      'ADMIN',
      'SALES_MANAGER',
      'SALES_EXECUTIVE',
      'MARKETING_MANAGER',
      'SUPPORT_EXECUTIVE',
    ])
    .default('SALES_EXECUTIVE'),
  languages: z.array(z.string()).optional(),
  permissions: z.record(z.boolean()).optional(),
  maxActiveLeads: z.number().int().min(1).max(500).optional(),
});

export const updateTeamMemberSchema = z.object({
  phoneNumber: z.string().max(30).optional(),
  department: z.string().max(80).optional(),
  designation: z.string().max(80).optional(),
  teamRole: z
    .enum([
      'BUSINESS_OWNER',
      'ADMIN',
      'SALES_MANAGER',
      'SALES_EXECUTIVE',
      'MARKETING_MANAGER',
      'SUPPORT_EXECUTIVE',
    ])
    .optional(),
  languages: z.array(z.string()).optional(),
  permissions: z.record(z.boolean()).optional(),
  maxActiveLeads: z.number().int().min(1).max(500).optional(),
  isActive: z.boolean().optional(),
});

export const createLeadSchema = z.object({
  websiteId: z.string().uuid().optional(),
  customerName: z.string().min(2).max(150),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(30).optional(),
  location: z.string().max(120).optional(),
  productOrService: z.string().max(150).optional(),
  industryName: z.string().max(120).optional(),
  category: z.string().max(100).optional(),
  source: z.string().max(80).optional(),
  preferredLanguage: z.string().max(50).optional(),
  emailOptIn: z.boolean().optional(),
  smsOptIn: z.boolean().optional(),
  whatsappOptIn: z.boolean().optional(),
  autoAssign: z.boolean().optional().default(true),
  metadataJson: z.record(z.unknown()).optional(),
});

export const assignLeadSchema = z.object({
  memberId: z.string().uuid().optional(),
  method: z.enum(['MANUAL', 'ROUND_ROBIN', 'SMART']).default('MANUAL'),
  reason: z.string().max(300).optional(),
});

export const createAssignmentRuleSchema = z.object({
  name: z.string().min(2).max(120),
  method: z.enum(['MANUAL', 'ROUND_ROBIN', 'SMART']).default('SMART'),
  priority: z.number().int().min(1).max(100).default(1),
  conditionsJson: z.record(z.unknown()).default({}),
  targetMemberIds: z.array(z.string().uuid()).min(1),
  isActive: z.boolean().optional().default(true),
});

export const createTemplateSchema = z.object({
  websiteId: z.string().uuid().optional(),
  name: z.string().min(2).max(150),
  channel: z.enum(['EMAIL', 'SMS', 'WHATSAPP', 'PUSH']),
  category: z.string().max(60).optional().default('LEAD'),
  language: z.string().max(50).optional().default('English'),
  tone: z.string().max(50).optional().default('Professional'),
  subject: z.string().max(250).optional(),
  body: z.string().min(1).max(10000),
  metaTemplateName: z.string().max(150).optional(),
  metaLanguageCode: z.string().max(20).optional(),
  dltTemplateId: z.string().max(100).optional(),
  isActive: z.boolean().optional().default(true),
});

export const aiGenerateTemplateSchema = z.object({
  websiteId: z.string().uuid().optional(),
  prompt: z.string().min(5).max(1000),
  channel: z.enum(['EMAIL', 'SMS', 'WHATSAPP', 'PUSH']),
  purpose: z.string().max(150).optional().default('Lead Confirmation'),
  customerType: z.string().max(100).optional().default('Prospective Customer'),
  tone: z.string().max(50).optional().default('Professional'),
  language: z.string().max(50).optional().default('English'),
  category: z.string().max(60).optional().default('LEAD'),
});

export const sendNotificationSchema = z.object({
  websiteId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  templateId: z.string().uuid().optional(),
  channel: z.enum(['EMAIL', 'SMS', 'WHATSAPP', 'PUSH']),
  recipient: z.string().min(2).max(200),
  subject: z.string().max(250).optional(),
  body: z.string().max(10000).optional(),
  variables: z.record(z.unknown()).optional(),
  userId: z.string().uuid().optional(),
  idempotencyKey: z.string().max(120).optional(),
});

export const pushSubscribeSchema = z.object({
  deviceToken: z.string().min(10).max(1000),
  platform: z.enum(['WEB', 'ANDROID', 'IOS']).optional().default('WEB'),
  deviceLabel: z.string().max(100).optional(),
});

export const createAutomationSchema = z.object({
  websiteId: z.string().uuid().optional(),
  name: z.string().min(2).max(150),
  description: z.string().max(500).optional(),
  triggerType: z.enum([
    'NEW_LEAD_CREATED',
    'LEAD_ASSIGNED',
    'LEAD_STATUS_CHANGED',
    'APPOINTMENT_BOOKED',
    'APPOINTMENT_RESCHEDULED',
    'APPOINTMENT_CANCELLED',
    'PAYMENT_RECEIVED',
    'CUSTOMER_REPLY_RECEIVED',
    'LEAD_INACTIVE',
    'FOLLOW_UP_DUE',
  ]),
  conditionsJson: z.record(z.unknown()).optional(),
  nodesJson: z.array(z.record(z.unknown())).min(1),
  edgesJson: z.array(z.record(z.unknown())).default([]),
  isActive: z.boolean().optional().default(true),
});

export const updatePreferenceSchema = z.object({
  eventType: z.string().min(2).max(80),
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  consentGranted: z.boolean().optional(),
});
