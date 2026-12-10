-- CreateEnum
CREATE TYPE "AIModuleType" AS ENUM ('BUSINESS_UNDERSTANDING', 'BEHAVIOUR_ANALYSIS', 'RECOMMENDATIONS', 'PERSONALIZATION', 'BUSINESS_INSIGHTS');

-- CreateEnum
CREATE TYPE "AIPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "AIRecommendationStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'APPLIED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "PersonalizationApprovalStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "InsightPeriodType" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');
-- CreateTable
CREATE TABLE "AISettings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "preferredProvider" TEXT NOT NULL DEFAULT 'auto',
    "modelName" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    "dailyRequestLimit" INTEGER NOT NULL DEFAULT 100,
    "monthlyTokenLimit" INTEGER NOT NULL DEFAULT 1000000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AISettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "module" "AIModuleType" NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessContext" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "industrySummary" TEXT NOT NULL,
    "businessModel" TEXT NOT NULL,
    "targetAudienceJson" JSONB NOT NULL,
    "productsAndServicesJson" JSONB NOT NULL,
    "businessGoalsJson" JSONB NOT NULL,
    "kpisJson" JSONB NOT NULL,
    "siteStructureSummary" TEXT NOT NULL,
    "configSignalsJson" JSONB,
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "providerUsed" TEXT NOT NULL DEFAULT 'deterministic-fallback',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessContext_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BehaviourAnalysisReport" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "dateRange" TEXT NOT NULL DEFAULT '30d',
    "summary" TEXT NOT NULL,
    "highInterestVisitorsJson" JSONB NOT NULL,
    "engagementMetricsJson" JSONB NOT NULL,
    "dropoffPatternsJson" JSONB NOT NULL,
    "segmentBreakdownJson" JSONB NOT NULL,
    "interestSignalsJson" JSONB NOT NULL,
    "providerUsed" TEXT NOT NULL DEFAULT 'deterministic-fallback',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BehaviourAnalysisReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessRecommendation" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "supportingData" JSONB NOT NULL,
    "expectedBenefit" TEXT NOT NULL,
    "priority" "AIPriority" NOT NULL DEFAULT 'MEDIUM',
    "suggestedAction" TEXT NOT NULL,
    "relatedPage" TEXT,
    "category" TEXT NOT NULL DEFAULT 'CONVERSION',
    "status" "AIRecommendationStatus" NOT NULL DEFAULT 'PENDING',
    "providerUsed" TEXT NOT NULL DEFAULT 'deterministic-fallback',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizationRule" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetSegment" TEXT NOT NULL,
    "conditions" JSONB NOT NULL,
    "actionType" TEXT NOT NULL,
    "actionPayload" JSONB NOT NULL,
    "relatedPage" TEXT,
    "reason" TEXT,
    "supportingData" JSONB,
    "approvalStatus" "PersonalizationApprovalStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isAiSuggested" BOOLEAN NOT NULL DEFAULT true,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "providerUsed" TEXT NOT NULL DEFAULT 'deterministic-fallback',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalizationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessInsightReport" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "periodType" "InsightPeriodType" NOT NULL DEFAULT 'WEEKLY',
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "insightTitle" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "supportingMetrics" JSONB NOT NULL,
    "comparisonMetrics" JSONB,
    "opportunityOrProblem" TEXT NOT NULL,
    "recommendedAction" TEXT NOT NULL,
    "actionPlanJson" JSONB NOT NULL,
    "anomaliesJson" JSONB NOT NULL,
    "priority" "AIPriority" NOT NULL DEFAULT 'MEDIUM',
    "confidenceLevel" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "providerUsed" TEXT NOT NULL DEFAULT 'deterministic-fallback',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessInsightReport_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE UNIQUE INDEX "AISettings_organizationId_key" ON "AISettings"("organizationId");

-- CreateIndex
CREATE INDEX "AISettings_organizationId_idx" ON "AISettings"("organizationId");

-- CreateIndex
CREATE INDEX "AIUsageLog_organizationId_idx" ON "AIUsageLog"("organizationId");

-- CreateIndex
CREATE INDEX "AIUsageLog_websiteId_idx" ON "AIUsageLog"("websiteId");

-- CreateIndex
CREATE INDEX "AIUsageLog_module_idx" ON "AIUsageLog"("module");

-- CreateIndex
CREATE INDEX "AIUsageLog_createdAt_idx" ON "AIUsageLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessContext_websiteId_key" ON "BusinessContext"("websiteId");

-- CreateIndex
CREATE INDEX "BusinessContext_organizationId_idx" ON "BusinessContext"("organizationId");

-- CreateIndex
CREATE INDEX "BusinessContext_websiteId_idx" ON "BusinessContext"("websiteId");

-- CreateIndex
CREATE INDEX "BehaviourAnalysisReport_organizationId_idx" ON "BehaviourAnalysisReport"("organizationId");

-- CreateIndex
CREATE INDEX "BehaviourAnalysisReport_websiteId_idx" ON "BehaviourAnalysisReport"("websiteId");

-- CreateIndex
CREATE INDEX "BehaviourAnalysisReport_generatedAt_idx" ON "BehaviourAnalysisReport"("generatedAt");

-- CreateIndex
CREATE INDEX "BusinessRecommendation_organizationId_idx" ON "BusinessRecommendation"("organizationId");

-- CreateIndex
CREATE INDEX "BusinessRecommendation_websiteId_idx" ON "BusinessRecommendation"("websiteId");

-- CreateIndex
CREATE INDEX "BusinessRecommendation_priority_idx" ON "BusinessRecommendation"("priority");

-- CreateIndex
CREATE INDEX "BusinessRecommendation_status_idx" ON "BusinessRecommendation"("status");

-- CreateIndex
CREATE INDEX "PersonalizationRule_organizationId_idx" ON "PersonalizationRule"("organizationId");

-- CreateIndex
CREATE INDEX "PersonalizationRule_websiteId_idx" ON "PersonalizationRule"("websiteId");

-- CreateIndex
CREATE INDEX "PersonalizationRule_approvalStatus_idx" ON "PersonalizationRule"("approvalStatus");

-- CreateIndex
CREATE INDEX "PersonalizationRule_isEnabled_idx" ON "PersonalizationRule"("isEnabled");

-- CreateIndex
CREATE INDEX "BusinessInsightReport_organizationId_idx" ON "BusinessInsightReport"("organizationId");

-- CreateIndex
CREATE INDEX "BusinessInsightReport_websiteId_idx" ON "BusinessInsightReport"("websiteId");

-- CreateIndex
CREATE INDEX "BusinessInsightReport_periodType_idx" ON "BusinessInsightReport"("periodType");

-- CreateIndex
CREATE INDEX "BusinessInsightReport_createdAt_idx" ON "BusinessInsightReport"("createdAt");
-- AddForeignKey
ALTER TABLE "AISettings" ADD CONSTRAINT "AISettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessContext" ADD CONSTRAINT "BusinessContext_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BehaviourAnalysisReport" ADD CONSTRAINT "BehaviourAnalysisReport_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessRecommendation" ADD CONSTRAINT "BusinessRecommendation_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalizationRule" ADD CONSTRAINT "PersonalizationRule_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessInsightReport" ADD CONSTRAINT "BusinessInsightReport_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

