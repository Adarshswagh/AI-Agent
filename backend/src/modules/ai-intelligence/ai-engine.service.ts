import axios from 'axios';
import { AIModuleType } from '@prisma/client';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';

export interface AIExecutionMeta {
  provider_used: string;
  model_used: string;
  is_llm_generated: boolean;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  duration_ms: number;
  fallback_reason?: string | null;
}

export class AIEngineService {
  /**
   * Retrieve (or initialize) tenant AI configuration.
   */
  async getOrCreateSettings(organizationId: string) {
    return prisma.aISettings.upsert({
      where: { organizationId },
      create: {
        organizationId,
        preferredProvider: 'auto',
        modelName: 'gpt-4o-mini',
        dailyRequestLimit: 100,
        monthlyTokenLimit: 1000000,
      },
      update: {},
    });
  }

  /**
   * Update tenant AI provider & rate limit configuration.
   */
  async updateSettings(
    organizationId: string,
    data: {
      preferredProvider?: 'auto' | 'openai' | 'ollama' | 'deterministic';
      modelName?: string;
      dailyRequestLimit?: number;
      monthlyTokenLimit?: number;
    }
  ) {
    await this.getOrCreateSettings(organizationId);
    return prisma.aISettings.update({
      where: { organizationId },
      data: {
        ...(data.preferredProvider ? { preferredProvider: data.preferredProvider } : {}),
        ...(data.modelName ? { modelName: data.modelName } : {}),
        ...(data.dailyRequestLimit !== undefined ? { dailyRequestLimit: data.dailyRequestLimit } : {}),
        ...(data.monthlyTokenLimit !== undefined ? { monthlyTokenLimit: data.monthlyTokenLimit } : {}),
      },
    });
  }

  /**
   * Enforce daily request and monthly token quotas per organization.
   */
  async enforceQuota(organizationId: string, module: AIModuleType, websiteId?: string) {
    const settings = await this.getOrCreateSettings(organizationId);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

    const [dailyCount, monthlyTokensAggr] = await Promise.all([
      prisma.aIUsageLog.count({
        where: {
          organizationId,
          createdAt: { gte: startOfDay },
          status: { in: ['SUCCESS', 'FALLBACK'] },
        },
      }),
      prisma.aIUsageLog.aggregate({
        where: {
          organizationId,
          createdAt: { gte: startOfMonth },
        },
        _sum: { totalTokens: true },
      }),
    ]);

    if (dailyCount >= settings.dailyRequestLimit) {
      await prisma.aIUsageLog.create({
        data: {
          organizationId,
          websiteId: websiteId || null,
          module,
          provider: settings.preferredProvider,
          model: settings.modelName,
          status: 'RATE_LIMITED',
          errorMessage: `Daily AI request quota (${settings.dailyRequestLimit}) exceeded.`,
        },
      });
      throw Object.assign(
        new Error(`Daily AI request limit (${settings.dailyRequestLimit}) reached for this organization.`),
        { statusCode: 429 }
      );
    }

    const usedMonthlyTokens = monthlyTokensAggr._sum.totalTokens || 0;
    if (usedMonthlyTokens >= settings.monthlyTokenLimit) {
      await prisma.aIUsageLog.create({
        data: {
          organizationId,
          websiteId: websiteId || null,
          module,
          provider: settings.preferredProvider,
          model: settings.modelName,
          status: 'RATE_LIMITED',
          errorMessage: `Monthly AI token budget (${settings.monthlyTokenLimit}) exceeded.`,
        },
      });
      throw Object.assign(
        new Error(`Monthly AI token budget (${settings.monthlyTokenLimit}) reached for this organization.`),
        { statusCode: 429 }
      );
    }

    return settings;
  }

  /**
   * Centralized AI service call to Python FastAPI with automatic quota verification, retries & token usage logging.
   */
  async invokeIntelligenceEndpoint<TResponse extends { ai_meta: AIExecutionMeta }>(params: {
    organizationId: string;
    websiteId?: string;
    module: AIModuleType;
    endpointPath: string;
    payload: Record<string, unknown>;
  }): Promise<TResponse> {
    const { organizationId, websiteId, module, endpointPath, payload } = params;
    const settings = await this.enforceQuota(organizationId, module, websiteId);

    const requestBody = {
      ...payload,
      provider_override: settings.preferredProvider,
      model_override: settings.modelName,
    };

    const url = `${env.AI_SERVICE_URL.replace(/\/+$/, '')}${endpointPath}`;
    let lastError: Error | null = null;
    const startedAt = Date.now();

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await axios.post<TResponse>(url, requestBody, { timeout: 60000 });
        const data = res.data;
        const meta = data.ai_meta;

        await prisma.aIUsageLog.create({
          data: {
            organizationId,
            websiteId: websiteId || null,
            module,
            provider: meta?.provider_used || 'unknown',
            model: meta?.model_used || settings.modelName,
            promptTokens: meta?.prompt_tokens || 0,
            completionTokens: meta?.completion_tokens || 0,
            totalTokens: meta?.total_tokens || 0,
            durationMs: meta?.duration_ms || Date.now() - startedAt,
            status: meta?.is_llm_generated ? 'SUCCESS' : 'FALLBACK',
            errorMessage: meta?.fallback_reason || null,
          },
        });

        return data;
      } catch (err) {
        lastError = err as Error;
        logger.warn({ attempt: attempt + 1, endpointPath, err: lastError.message }, 'AI service call failed');
      }
    }

    await prisma.aIUsageLog.create({
      data: {
        organizationId,
        websiteId: websiteId || null,
        module,
        provider: settings.preferredProvider,
        model: settings.modelName,
        durationMs: Date.now() - startedAt,
        status: 'FAILED',
        errorMessage: lastError?.message || 'AI service unreachable',
      },
    });

    throw Object.assign(
      new Error(`AI Intelligence service unavailable (${endpointPath}): ${lastError?.message || 'Unknown error'}`),
      { statusCode: 503 }
    );
  }

  /**
   * Retrieve AI provider health + tenant token usage stats + recent logs.
   */
  async getUsageOverview(organizationId: string) {
    const settings = await this.getOrCreateSettings(organizationId);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

    const [dailyCount, monthStats, recentLogs] = await Promise.all([
      prisma.aIUsageLog.count({
        where: { organizationId, createdAt: { gte: startOfDay } },
      }),
      prisma.aIUsageLog.aggregate({
        where: { organizationId, createdAt: { gte: startOfMonth } },
        _sum: { promptTokens: true, completionTokens: true, totalTokens: true },
        _count: { id: true },
      }),
      prisma.aIUsageLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          website: { select: { name: true, domain: true } },
        },
      }),
    ]);

    let runtimeProviderStatus: Record<string, unknown> = {
      configured_mode: 'unreachable',
      openai_configured: false,
      ollama_available: false,
    };

    try {
      const res = await axios.get(
        `${env.AI_SERVICE_URL.replace(/\/+$/, '')}/api/ai/intelligence/providers/status`,
        { timeout: 3000 }
      );
      runtimeProviderStatus = res.data;
    } catch {
      // AI FastAPI offline
    }

    return {
      settings,
      runtimeProviderStatus,
      usage: {
        requestsToday: dailyCount,
        dailyRequestLimit: settings.dailyRequestLimit,
        requestsThisMonth: monthStats._count.id || 0,
        promptTokensThisMonth: monthStats._sum.promptTokens || 0,
        completionTokensThisMonth: monthStats._sum.completionTokens || 0,
        totalTokensThisMonth: monthStats._sum.totalTokens || 0,
        monthlyTokenLimit: settings.monthlyTokenLimit,
      },
      recentLogs,
    };
  }
}

export const aiEngineService = new AIEngineService();
