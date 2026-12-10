-- CreateEnum
CREATE TYPE "TeamRole" AS ENUM ('BUSINESS_OWNER', 'ADMIN', 'SALES_MANAGER', 'SALES_EXECUTIVE', 'MARKETING_MANAGER', 'SUPPORT_EXECUTIVE');

-- CreateEnum
CREATE TYPE "CommunicationChannel" AS ENUM ('EMAIL', 'WHATSAPP', 'SMS', 'PUSH');

-- CreateEnum
CREATE TYPE "IntegrationModel" AS ENUM ('OWN', 'SHARED');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "AssignmentMethod" AS ENUM ('MANUAL', 'ROUND_ROBIN', 'SMART');

-- CreateEnum
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'RETRIED');

-- CreateEnum
CREATE TYPE "AutomationTriggerType" AS ENUM ('NEW_LEAD_CREATED', 'LEAD_ASSIGNED', 'LEAD_STATUS_CHANGED', 'APPOINTMENT_BOOKED', 'APPOINTMENT_RESCHEDULED', 'APPOINTMENT_CANCELLED', 'PAYMENT_RECEIVED', 'CUSTOMER_REPLY_RECEIVED', 'LEAD_INACTIVE', 'FOLLOW_UP_DUE');

-- AlterTable OrganizationMember
ALTER TABLE "OrganizationMember" ADD COLUMN IF NOT EXISTS "teamRole" "TeamRole" NOT NULL DEFAULT 'SALES_EXECUTIVE',
  ADD COLUMN IF NOT EXISTS "department" TEXT,
  ADD COLUMN IF NOT EXISTS "designation" TEXT,
  ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "languagesJson" JSONB,
  ADD COLUMN IF NOT EXISTS "permissionsJson" JSONB,
  ADD COLUMN IF NOT EXISTS "maxActiveLeads" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
-- CreateTable
CREATE TABLE "PlatformSharedProvider" (
    "id" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "providerName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "senderConfig" JSONB,
    "credentialsEncrypted" TEXT NOT NULL,
    "dailyQuotaLimit" INTEGER NOT NULL DEFAULT 1000,
    "monthlyQuotaLimit" INTEGER NOT NULL DEFAULT 25000,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSharedProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessIntegration" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "integrationModel" "IntegrationModel" NOT NULL DEFAULT 'OWN',
    "providerName" TEXT NOT NULL,
    "senderConfig" JSONB,
    "credentialsEncrypted" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "lastTestedAt" TIMESTAMP(3),
    "lastTestError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushDeviceSubscription" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deviceToken" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'WEB',
    "deviceLabel" TEXT,
    "userAgent" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushDeviceSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "assignedToMemberId" TEXT,
    "customerName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "productOrService" TEXT,
    "industryName" TEXT,
    "category" TEXT,
    "source" TEXT NOT NULL DEFAULT 'website',
    "preferredLanguage" TEXT NOT NULL DEFAULT 'English',
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "followUpStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "emailOptIn" BOOLEAN NOT NULL DEFAULT true,
    "smsOptIn" BOOLEAN NOT NULL DEFAULT true,
    "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
    "metadataJson" JSONB,
    "lastContactedAt" TIMESTAMP(3),
    "assignedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "method" "AssignmentMethod" NOT NULL DEFAULT 'MANUAL',
    "assignedByUserId" TEXT,
    "ruleId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadActivity" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "memberId" TEXT,
    "activityType" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadAssignmentRule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "method" "AssignmentMethod" NOT NULL DEFAULT 'SMART',
    "priority" INTEGER NOT NULL DEFAULT 1,
    "conditionsJson" JSONB NOT NULL,
    "targetMemberIds" JSONB NOT NULL,
    "roundRobinCursor" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadAssignmentRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "name" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'LEAD',
    "language" TEXT NOT NULL DEFAULT 'English',
    "tone" TEXT DEFAULT 'Professional',
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "variablesJson" JSONB,
    "metaTemplateName" TEXT,
    "metaLanguageCode" TEXT DEFAULT 'en_US',
    "metaApprovalStatus" TEXT,
    "dltTemplateId" TEXT,
    "isAiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "approvalStatus" "PersonalizationApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppConversation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "leadId" TEXT,
    "customerPhone" TEXT NOT NULL,
    "customerName" TEXT,
    "lastCustomerMessageAt" TIMESTAMP(3),
    "lastMessagePreview" TEXT,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "messageType" TEXT NOT NULL DEFAULT 'template',
    "templateName" TEXT,
    "content" TEXT NOT NULL,
    "metaMessageId" TEXT,
    "deliveryStatus" "NotificationDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationAutomation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "triggerType" "AutomationTriggerType" NOT NULL,
    "conditionsJson" JSONB,
    "nodesJson" JSONB NOT NULL,
    "edgesJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationAutomation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationAutomationRun" (
    "id" TEXT NOT NULL,
    "automationId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "leadId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "traceJson" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "NotificationAutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "whatsappEnabled" BOOLEAN NOT NULL DEFAULT false,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isMandatory" BOOLEAN NOT NULL DEFAULT false,
    "consentGranted" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "websiteId" TEXT,
    "leadId" TEXT,
    "templateId" TEXT,
    "automationId" TEXT,
    "idempotencyKey" TEXT,
    "channel" "CommunicationChannel" NOT NULL,
    "provider" TEXT NOT NULL,
    "integrationModel" "IntegrationModel" NOT NULL DEFAULT 'OWN',
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "renderedBody" TEXT NOT NULL,
    "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "providerMessageId" TEXT,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationJob" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "logId" TEXT,
    "queueName" TEXT NOT NULL,
    "bullJobId" TEXT,
    "jobType" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "OrganizationMember_teamRole_idx" ON "OrganizationMember"("teamRole");

-- CreateIndex
CREATE INDEX "OrganizationMember_isActive_idx" ON "OrganizationMember"("isActive");

-- CreateIndex
-- CreateIndex
CREATE INDEX "PlatformSharedProvider_channel_idx" ON "PlatformSharedProvider"("channel");

-- CreateIndex
CREATE INDEX "PlatformSharedProvider_isActive_idx" ON "PlatformSharedProvider"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformSharedProvider_channel_providerName_key" ON "PlatformSharedProvider"("channel", "providerName");

-- CreateIndex
CREATE INDEX "BusinessIntegration_organizationId_idx" ON "BusinessIntegration"("organizationId");

-- CreateIndex
CREATE INDEX "BusinessIntegration_channel_idx" ON "BusinessIntegration"("channel");

-- CreateIndex
CREATE INDEX "BusinessIntegration_isActive_idx" ON "BusinessIntegration"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessIntegration_organizationId_channel_key" ON "BusinessIntegration"("organizationId", "channel");

-- CreateIndex
CREATE INDEX "PushDeviceSubscription_organizationId_idx" ON "PushDeviceSubscription"("organizationId");

-- CreateIndex
CREATE INDEX "PushDeviceSubscription_userId_idx" ON "PushDeviceSubscription"("userId");

-- CreateIndex
CREATE INDEX "PushDeviceSubscription_isActive_idx" ON "PushDeviceSubscription"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PushDeviceSubscription_userId_deviceToken_key" ON "PushDeviceSubscription"("userId", "deviceToken");

-- CreateIndex
CREATE INDEX "Lead_organizationId_idx" ON "Lead"("organizationId");

-- CreateIndex
CREATE INDEX "Lead_websiteId_idx" ON "Lead"("websiteId");

-- CreateIndex
CREATE INDEX "Lead_assignedToMemberId_idx" ON "Lead"("assignedToMemberId");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "LeadAssignment_organizationId_idx" ON "LeadAssignment"("organizationId");

-- CreateIndex
CREATE INDEX "LeadAssignment_leadId_idx" ON "LeadAssignment"("leadId");

-- CreateIndex
CREATE INDEX "LeadAssignment_memberId_idx" ON "LeadAssignment"("memberId");

-- CreateIndex
CREATE INDEX "LeadAssignment_createdAt_idx" ON "LeadAssignment"("createdAt");

-- CreateIndex
CREATE INDEX "LeadActivity_organizationId_idx" ON "LeadActivity"("organizationId");

-- CreateIndex
CREATE INDEX "LeadActivity_leadId_idx" ON "LeadActivity"("leadId");

-- CreateIndex
CREATE INDEX "LeadActivity_createdAt_idx" ON "LeadActivity"("createdAt");

-- CreateIndex
CREATE INDEX "LeadAssignmentRule_organizationId_idx" ON "LeadAssignmentRule"("organizationId");

-- CreateIndex
CREATE INDEX "LeadAssignmentRule_isActive_idx" ON "LeadAssignmentRule"("isActive");

-- CreateIndex
CREATE INDEX "LeadAssignmentRule_priority_idx" ON "LeadAssignmentRule"("priority");

-- CreateIndex
CREATE INDEX "NotificationTemplate_organizationId_idx" ON "NotificationTemplate"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationTemplate_websiteId_idx" ON "NotificationTemplate"("websiteId");

-- CreateIndex
CREATE INDEX "NotificationTemplate_channel_idx" ON "NotificationTemplate"("channel");

-- CreateIndex
CREATE INDEX "NotificationTemplate_isActive_idx" ON "NotificationTemplate"("isActive");

-- CreateIndex
CREATE INDEX "WhatsAppConversation_organizationId_idx" ON "WhatsAppConversation"("organizationId");

-- CreateIndex
CREATE INDEX "WhatsAppConversation_leadId_idx" ON "WhatsAppConversation"("leadId");

-- CreateIndex
CREATE INDEX "WhatsAppConversation_updatedAt_idx" ON "WhatsAppConversation"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppConversation_organizationId_customerPhone_key" ON "WhatsAppConversation"("organizationId", "customerPhone");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppMessage_metaMessageId_key" ON "WhatsAppMessage"("metaMessageId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_conversationId_idx" ON "WhatsAppMessage"("conversationId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_organizationId_idx" ON "WhatsAppMessage"("organizationId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_metaMessageId_idx" ON "WhatsAppMessage"("metaMessageId");

-- CreateIndex
CREATE INDEX "NotificationAutomation_organizationId_idx" ON "NotificationAutomation"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationAutomation_triggerType_idx" ON "NotificationAutomation"("triggerType");

-- CreateIndex
CREATE INDEX "NotificationAutomation_isActive_idx" ON "NotificationAutomation"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationAutomationRun_idempotencyKey_key" ON "NotificationAutomationRun"("idempotencyKey");

-- CreateIndex
CREATE INDEX "NotificationAutomationRun_automationId_idx" ON "NotificationAutomationRun"("automationId");

-- CreateIndex
CREATE INDEX "NotificationAutomationRun_organizationId_idx" ON "NotificationAutomationRun"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationAutomationRun_leadId_idx" ON "NotificationAutomationRun"("leadId");

-- CreateIndex
CREATE INDEX "NotificationAutomationRun_status_idx" ON "NotificationAutomationRun"("status");

-- CreateIndex
CREATE INDEX "NotificationPreference_organizationId_idx" ON "NotificationPreference"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationPreference_userId_idx" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_organizationId_userId_eventType_key" ON "NotificationPreference"("organizationId", "userId", "eventType");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_idempotencyKey_key" ON "NotificationLog"("idempotencyKey");

-- CreateIndex
CREATE INDEX "NotificationLog_organizationId_idx" ON "NotificationLog"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationLog_channel_idx" ON "NotificationLog"("channel");

-- CreateIndex
CREATE INDEX "NotificationLog_status_idx" ON "NotificationLog"("status");

-- CreateIndex
CREATE INDEX "NotificationLog_providerMessageId_idx" ON "NotificationLog"("providerMessageId");

-- CreateIndex
CREATE INDEX "NotificationLog_createdAt_idx" ON "NotificationLog"("createdAt");

-- CreateIndex
CREATE INDEX "NotificationJob_organizationId_idx" ON "NotificationJob"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationJob_queueName_idx" ON "NotificationJob"("queueName");

-- CreateIndex
CREATE INDEX "NotificationJob_status_idx" ON "NotificationJob"("status");

-- AddForeignKey
ALTER TABLE "BusinessIntegration" ADD CONSTRAINT "BusinessIntegration_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushDeviceSubscription" ADD CONSTRAINT "PushDeviceSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedToMemberId_fkey" FOREIGN KEY ("assignedToMemberId") REFERENCES "OrganizationMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadAssignment" ADD CONSTRAINT "LeadAssignment_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadAssignment" ADD CONSTRAINT "LeadAssignment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "OrganizationMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadActivity" ADD CONSTRAINT "LeadActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadActivity" ADD CONSTRAINT "LeadActivity_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "OrganizationMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadAssignmentRule" ADD CONSTRAINT "LeadAssignmentRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationTemplate" ADD CONSTRAINT "NotificationTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationTemplate" ADD CONSTRAINT "NotificationTemplate_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppConversation" ADD CONSTRAINT "WhatsAppConversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppConversation" ADD CONSTRAINT "WhatsAppConversation_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessage" ADD CONSTRAINT "WhatsAppMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "WhatsAppConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationAutomation" ADD CONSTRAINT "NotificationAutomation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationAutomation" ADD CONSTRAINT "NotificationAutomation_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationAutomationRun" ADD CONSTRAINT "NotificationAutomationRun_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "NotificationAutomation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "NotificationAutomation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationJob" ADD CONSTRAINT "NotificationJob_logId_fkey" FOREIGN KEY ("logId") REFERENCES "NotificationLog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

