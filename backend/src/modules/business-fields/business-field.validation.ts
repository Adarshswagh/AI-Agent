import { z } from 'zod';
import { FieldType } from '@prisma/client';

export const createCustomFieldSchema = z.object({
  fieldKey: z.string().min(1).max(80).optional(),
  fieldLabel: z.string().min(1, 'Field label is required').max(120),
  fieldType: z.nativeEnum(FieldType).optional().default(FieldType.TEXT),
  description: z.string().max(300).optional(),
  isRequired: z.boolean().optional().default(false),
  defaultValue: z.string().max(300).optional(),
  options: z
    .array(
      z.object({
        label: z.string().min(1),
        value: z.string().min(1),
      })
    )
    .optional(),
  displayOrder: z.number().int().min(0).max(999).optional(),
});

export const updateFieldSchema = z.object({
  fieldLabel: z.string().min(1).max(120).optional(),
  fieldType: z.nativeEnum(FieldType).optional(),
  description: z.string().max(300).optional().nullable(),
  isRequired: z.boolean().optional(),
  options: z
    .array(
      z.object({
        label: z.string().min(1),
        value: z.string().min(1),
      })
    )
    .optional()
    .nullable(),
  displayOrder: z.number().int().min(0).max(999).optional(),
});

export const saveFieldValuesSchema = z.object({
  values: z.record(z.unknown()),
});
