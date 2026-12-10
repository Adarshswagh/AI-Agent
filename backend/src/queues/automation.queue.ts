import { Queue, Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { automationEngineService } from '../modules/notifications/automation-engine.service';

export interface AutomationJobData {
  runId: string;
  automationId: string;
  organizationId: string;
  leadId?: string;
  startStepIndex: number;
}

export const AUTOMATION_QUEUE_NAME = 'notification-automations';

export let automationQueue: Queue<AutomationJobData> | null = null;
export let automationWorker: Worker<AutomationJobData> | null = null;

if (!env.USE_IN_MEMORY_REDIS) {
  automationQueue = new Queue<AutomationJobData>(AUTOMATION_QUEUE_NAME, {
    connection: redisConfig,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 300,
      removeOnFail: 500,
    },
  });

  automationWorker = new Worker<AutomationJobData>(
    AUTOMATION_QUEUE_NAME,
    async (job: Job<AutomationJobData>) => {
      await automationEngineService.executeRunFromStep(job.data);
    },
    {
      connection: redisConfig,
      concurrency: 4,
    }
  );

  automationWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Automation job failed');
  });
}

export async function enqueueAutomationRun(data: AutomationJobData, delayMs: number = 0) {
  if (env.USE_IN_MEMORY_REDIS || !automationQueue) {
    if (delayMs > 0) {
      const cappedDelay = Math.min(delayMs, 30000);
      setTimeout(() => {
        automationEngineService.executeRunFromStep(data).catch((err) => {
          logger.error({ err }, 'Delayed in-memory automation execution error');
        });
      }, cappedDelay).unref();
    } else {
      setImmediate(() => {
        automationEngineService.executeRunFromStep(data).catch((err) => {
          logger.error({ err }, 'In-memory automation execution error');
        });
      });
    }
    return;
  }

  await automationQueue.add('run-automation', data, {
    delay: delayMs > 0 ? delayMs : undefined,
  });
}
