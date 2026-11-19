import { Queue, Worker, type QueueOptions, type WorkerOptions } from 'bullmq';
import { redisConfig } from '../config/redis';
import { logger } from '../utils/logger';

// Default BullMQ queue options using the centralized Redis connection config
export const defaultQueueOptions: QueueOptions = {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
};

export const defaultWorkerOptions: WorkerOptions = {
  connection: redisConfig,
  concurrency: 5,
};

// Queue names registry for future background jobs
export const QUEUE_NAMES = {
  WEBSITE_SCAN: 'website-scan',
  AI_ANALYSIS: 'ai-analysis',
  REPORT_GENERATION: 'report-generation',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export function createQueue(name: QueueName, options?: Partial<QueueOptions>): Queue {
  logger.info({ queueName: name }, 'Initializing BullMQ queue');
  return new Queue(name, {
    ...defaultQueueOptions,
    ...options,
  });
}

