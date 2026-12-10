import { prisma } from '../../config/database';
import { FieldType } from '@prisma/client';

export interface CreateCustomFieldDTO {
  fieldKey: string;
  fieldLabel: string;
  fieldType: FieldType;
  description?: string;
  isRequired?: boolean;
  defaultValue?: string;
  options?: Array<{ label: string; value: string }>;
  displayOrder?: number;
}

export class BusinessFieldService {
  async getFieldsForWebsite(websiteId: string, organizationId: string) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: {
        businessProfile: {
          include: { industry: true },
        },
        fieldValues: true,
      },
    });

    if (!website) {
      throw new Error('Website not found in your organization.');
    }

    const industryId = website.businessProfile?.industryId;

    // Fetch industry default fields + custom fields created by this organization
    const fieldDefinitions = await prisma.dynamicFieldDefinition.findMany({
      where: {
        isActive: true,
        OR: [
          ...(industryId ? [{ industryId }] : []),
          { organizationId },
        ],
      },
      orderBy: { displayOrder: 'asc' },
    });

    // Map existing field values to definitions
    const valueMap = new Map<string, unknown>();
    for (const val of website.fieldValues) {
      valueMap.set(val.fieldKey, val.value);
    }

    return fieldDefinitions.map((field) => ({
      ...field,
      currentValue: valueMap.has(field.fieldKey) ? valueMap.get(field.fieldKey) : field.defaultValue || null,
    }));
  }

  async addCustomField(websiteId: string, organizationId: string, data: CreateCustomFieldDTO) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
      include: { businessProfile: true },
    });

    if (!website) {
      throw new Error('Website not found.');
    }

    const rawKey = data.fieldKey || data.fieldLabel;
    const normalizedKey = rawKey
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!normalizedKey) {
      throw new Error('Field key could not be derived from field label.');
    }

    const existing = await prisma.dynamicFieldDefinition.findFirst({
      where: {
        organizationId,
        fieldKey: normalizedKey,
      },
    });

    if (existing) {
      throw new Error(`A field with key '${normalizedKey}' already exists for this organization.`);
    }

    return prisma.dynamicFieldDefinition.create({
      data: {
        organizationId,
        industryId: website.businessProfile?.industryId || null,
        fieldKey: normalizedKey,
        fieldLabel: data.fieldLabel,
        fieldType: data.fieldType || FieldType.TEXT,
        description: data.description,
        isRequired: data.isRequired ?? false,
        defaultValue: data.defaultValue,
        options: data.options || undefined,
        displayOrder: data.displayOrder ?? 99,
        isActive: true,
      },
    });
  }

  async updateFieldDefinition(fieldId: string, organizationId: string, data: Partial<CreateCustomFieldDTO>) {
    const field = await prisma.dynamicFieldDefinition.findFirst({
      where: { id: fieldId, organizationId },
    });

    if (!field) {
      throw new Error('Field definition not found or you lack permission to edit system default fields.');
    }

    return prisma.dynamicFieldDefinition.update({
      where: { id: fieldId },
      data: {
        fieldLabel: data.fieldLabel,
        fieldType: data.fieldType,
        description: data.description,
        isRequired: data.isRequired,
        options: data.options || undefined,
        displayOrder: data.displayOrder,
      },
    });
  }

  async deleteFieldDefinition(fieldId: string, organizationId: string) {
    const field = await prisma.dynamicFieldDefinition.findFirst({
      where: { id: fieldId, organizationId },
    });

    if (!field) {
      throw new Error('Field definition not found or is a system default field.');
    }

    return prisma.dynamicFieldDefinition.update({
      where: { id: fieldId },
      data: { isActive: false },
    });
  }

  async saveFieldValues(websiteId: string, organizationId: string, values: Record<string, unknown>) {
    const website = await prisma.website.findFirst({
      where: { id: websiteId, organizationId },
    });

    if (!website) {
      throw new Error('Website not found.');
    }

    const operations = Object.entries(values).map(([fieldKey, value]) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const jsonValue = (value === undefined ? null : value) as any;
      return prisma.businessFieldValue.upsert({
        where: {
          websiteId_fieldKey: {
            websiteId,
            fieldKey,
          },
        },
        update: { value: jsonValue },
        create: {
          websiteId,
          fieldKey,
          value: jsonValue,
        },
      });
    });

    return prisma.$transaction(operations);
  }
}

export const businessFieldService = new BusinessFieldService();

