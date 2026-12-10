import { z } from 'zod';
import { Role } from '@prisma/client';

export const createOrganizationSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(100),
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  billingEmail: z.string().email('Invalid billing email').optional().or(z.literal('')),
});

export const addMemberSchema = z.object({
  email: z.string().email('Invalid user email').toLowerCase(),
  role: z.nativeEnum(Role).optional().default(Role.MEMBER),
});
