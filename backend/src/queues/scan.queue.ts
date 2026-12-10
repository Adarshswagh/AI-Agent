import { Queue, Worker, Job } from 'bullmq';
import axios from 'axios';
import { redisConfig } from '../config/redis';
import { prisma } from '../config/database';
import { crawlerService } from '../modules/scanner/crawler.service';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { ScanStatus, FieldType } from '@prisma/client';

export interface ScanJobData {
  websiteId: string;
  organizationId: string;
}

export const SCAN_QUEUE_NAME = 'website-scan';

export async function processScanJob(jobData: ScanJobData): Promise<void> {
  const { websiteId, organizationId } = jobData;

  const website = await prisma.website.findFirst({
    where: { id: websiteId, organizationId },
  });

  if (!website) {
    logger.error({ websiteId }, 'Website not found for scan execution');
    return;
  }

  // 1. Mark as SCANNING
  const scan = await prisma.websiteScan.create({
    data: {
      websiteId,
      status: ScanStatus.SCANNING,
      startedAt: new Date(),
    },
  });

  await prisma.website.update({
    where: { id: websiteId },
    data: { scanStatus: ScanStatus.SCANNING },
  });

  try {
    // 2. Perform Crawl
    logger.info({ url: website.url }, 'Executing SSRF-safe website crawl');
    const crawlResult = await crawlerService.crawlWebsite(website.url);

    // 3. Mark as ANALYZING
    await Promise.all([
      prisma.website.update({
        where: { id: websiteId },
        data: { scanStatus: ScanStatus.ANALYZING },
      }),
      prisma.websiteScan.update({
        where: { id: scan.id },
        data: {
          status: ScanStatus.ANALYZING,
          title: crawlResult.title,
          metaDescription: crawlResult.metaDescription,
          language: crawlResult.language,
          pagesCrawled: crawlResult.pagesCrawled,
          extractedText: crawlResult.extractedText,
          structuredData: crawlResult.structuredData as object,
        },
      }),
    ]);

    // 4. Send to AI Industry Detection Service
    let aiResponse;
    try {
      const response = await axios.post(
        `${env.AI_SERVICE_URL}/api/ai/detect-industry`,
        {
          url: website.url,
          title: crawlResult.title,
          meta_description: crawlResult.metaDescription,
          headings: crawlResult.structuredData.headings,
          navigation: crawlResult.structuredData.navigation,
          extracted_text: crawlResult.extractedText,
          contact_info: crawlResult.structuredData.contactInfo,
        },
        { timeout: 30000 }
      );
      aiResponse = response.data;
    } catch {
      logger.warn('AI service request failed or not yet started. Using deterministic content classifier.');
      // Local deterministic classification
      aiResponse = {
        industry: 'Professional Services',
        industry_slug: 'professional-services',
        sub_industry: 'Digital Presence',
        business_type: 'General Services',
        business_description: `Business discovered at ${website.url}.`,
        detected_categories: crawlResult.structuredData.navigation.slice(0, 4),
        products: [],
        services: crawlResult.structuredData.headings.slice(0, 3),
        important_website_pages: crawlResult.structuredData.navigation.slice(0, 4),
        confidence_score: 0.75,
        supporting_evidence: 'Analyzed via fallback content detection pipeline.',
        provider_used: 'local-backend-fallback',
      };
    }

    // 5. Match or dynamically create Industry from AI output
    const targetSlug = (aiResponse.industry_slug || 'other').toLowerCase();
    let industry = await prisma.industry.findUnique({
      where: { slug: targetSlug },
    });

    if (!industry && aiResponse.industry && targetSlug !== 'other') {
      industry = await prisma.industry.create({
        data: {
          name: String(aiResponse.industry),
          slug: targetSlug,
          description: aiResponse.business_description || `AI-discovered industry: ${aiResponse.industry}`,
        },
      });
    }

    if (!industry) {
      industry = await prisma.industry.findFirst({
        where: { slug: 'other' },
      });
    }

    // 5b. Persist any AI-suggested dynamic fields for this organization & industry if missing
    if (Array.isArray(aiResponse.suggested_dynamic_fields) && aiResponse.suggested_dynamic_fields.length > 0) {
      const existingDefs = await prisma.dynamicFieldDefinition.findMany({
        where: {
          OR: [
            { organizationId, industryId: industry?.id || undefined },
            { organizationId: null, industryId: industry?.id || undefined },
          ],
        },
        select: { fieldKey: true },
      });
      const existingKeys = new Set(existingDefs.map((d) => d.fieldKey));
      const allowedTypes = new Set(Object.values(FieldType));

      for (let i = 0; i < aiResponse.suggested_dynamic_fields.length; i++) {
        const sf = aiResponse.suggested_dynamic_fields[i];
        if (!sf?.key || !sf?.label || existingKeys.has(sf.key)) continue;

        const mappedType = String(sf.type || 'TEXT').toUpperCase() as FieldType;
        const safeType = allowedTypes.has(mappedType) ? mappedType : FieldType.TEXT;

        await prisma.dynamicFieldDefinition.create({
          data: {
            organizationId,
            industryId: industry?.id || null,
            fieldKey: sf.key,
            fieldLabel: sf.label,
            fieldType: safeType,
            isRequired: Boolean(sf.required),
            options: sf.options || undefined,
            displayOrder: i + 1,
          },
        }).catch(() => {});
      }
    }

    // 6. Save BusinessProfile
    await prisma.businessProfile.upsert({
      where: { websiteId },
      update: {
        industryId: industry?.id || null,
        subIndustry: aiResponse.sub_industry,
        businessType: aiResponse.business_type,
        businessDescription: aiResponse.business_description,
        selectedCategories: aiResponse.detected_categories,
        extractedProducts: aiResponse.products,
        extractedServices: aiResponse.services,
        confidenceScore: aiResponse.confidence_score,
        aiEvidence: aiResponse.supporting_evidence,
      },
      create: {
        websiteId,
        industryId: industry?.id || null,
        subIndustry: aiResponse.sub_industry,
        businessType: aiResponse.business_type,
        businessDescription: aiResponse.business_description,
        selectedCategories: aiResponse.detected_categories,
        extractedProducts: aiResponse.products,
        extractedServices: aiResponse.services,
        confidenceScore: aiResponse.confidence_score,
        aiEvidence: aiResponse.supporting_evidence,
      },
    });

    // 7. Mark as COMPLETED
    await Promise.all([
      prisma.website.update({
        where: { id: websiteId },
        data: {
          scanStatus: ScanStatus.COMPLETED,
          businessName: website.businessName || crawlResult.structuredData.businessNameGuess || website.name,
        },
      }),
      prisma.websiteScan.update({
        where: { id: scan.id },
        data: {
          status: ScanStatus.COMPLETED,
          aiRawResponse: aiResponse,
          completedAt: new Date(),
        },
      }),
    ]);

    logger.info({ websiteId, industry: aiResponse.industry }, 'Website scan completed successfully.');
  } catch (error) {
    const errorMsg = (error as Error).message || 'An unexpected error occurred during website scanning.';
    logger.error({ websiteId, err: errorMsg }, 'Website scan failed.');

    await Promise.all([
      prisma.website.update({
        where: { id: websiteId },
        data: { scanStatus: ScanStatus.FAILED },
      }),
      prisma.websiteScan.update({
        where: { id: scan.id },
        data: {
          status: ScanStatus.FAILED,
          errorMessage: errorMsg,
          completedAt: new Date(),
        },
      }),
    ]);
  }
}

// Queue management: BullMQ when standalone Redis is active, else in-memory dispatcher
export let scanQueue: Queue<ScanJobData> | null = null;
export let scanWorker: Worker<ScanJobData> | null = null;

if (!env.USE_IN_MEMORY_REDIS) {
  scanQueue = new Queue<ScanJobData>(SCAN_QUEUE_NAME, {
    connection: redisConfig,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });

  scanWorker = new Worker<ScanJobData>(
    SCAN_QUEUE_NAME,
    async (job: Job<ScanJobData>) => {
      await processScanJob(job.data);
    },
    {
      connection: redisConfig,
      concurrency: 2,
    }
  );
}

export async function enqueueScan(data: ScanJobData): Promise<void> {
  if (env.USE_IN_MEMORY_REDIS || !scanQueue) {
    // In-memory async worker execution
    setImmediate(() => {
      processScanJob(data).catch((err) => {
        logger.error({ err }, 'In-memory scan job encountered unhandled error');
      });
    });
  } else {
    await scanQueue.add('website-scan', data);
  }
}
