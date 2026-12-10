import { Queue, Worker, Job } from 'bullmq';
import { CommunicationChannel, NotificationDeliveryStatus } from '@prisma/client';
import { redisConfig } from '../config/redis';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { prisma } from '../config/database';
import { notificationDispatchService } from '../modules/notifications/notification-dispatch.service';

export interface ChannelNotificationJobData {
  logId: string;
  jobRecordId: string;
}

export const NOTIFICATION_QUEUE_NAMES = {
  EMAIL: 'email-notifications',
  SMS: 'sms-notifications',
  WHATSAPP: 'whatsapp-notifications',
  PUSH: 'push-notifications',
} as const;

export const notificationQueues: Partial<Record<CommunicationChannel, Queue<ChannelNotificationJobData>>> = {};
export const notificationWorkers: Worker<ChannelNotificationJobData>[] = [];

function createChannelQueueAndWorker(channel: CommunicationChannel, queueName: string) {
  if (env.USE_IN_MEMORY_REDIS) return;

  const queue = new Queue<ChannelNotificationJobData>(queueName, {
    connection: redisConfig,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  const worker = new Worker<ChannelNotificationJobData>(
    queueName,
    async (job: Job<ChannelNotificationJobData>) => {
      await executeNotificationJobWithTracking(job.data, job.attemptsMade + 1);
    },
    {
      connection: redisConfig,
      concurrency: 5,
    }
  );

  worker.on('failed', async (job, err) => {
    logger.error({ queueName, jobId: job?.id, err: err.message }, 'Notification job failed');
    if (job?.data?.jobRecordId && job.attemptsMade >= (job.opts.attempts || 3)) {
      await prisma.notificationJob
        .update({
          where: { id: job.data.jobRecordId },
          data: { status: 'DEAD_LETTER', lastError: err.message },
        })
        .catch(() => {});
    }
  });

  notificationQueues[channel] = queue;
  notificationWorkers.push(worker);
}

createChannelQueueAndWorker(CommunicationChannel.EMAIL, NOTIFICATION_QUEUE_NAMES.EMAIL);
createChannelQueueAndWorker(CommunicationChannel.SMS, NOTIFICATION_QUEUE_NAMES.SMS);
createChannelQueueAndWorker(CommunicationChannel.WHATSAPP, NOTIFICATION_QUEUE_NAMES.WHATSAPP);
createChannelQueueAndWorker(CommunicationChannel.PUSH, NOTIFICATION_QUEUE_NAMES.PUSH);

export async function executeNotificationJobWithTracking(
  data: ChannelNotificationJobData,
  attemptNumber: number = 1
) {
  await prisma.notificationJob
    .update({
      where: { id: data.jobRecordId },
      data: { status: 'PROCESSING', attempts: attemptNumber },
    })
    .catch(() => {});

  try {
    await notificationDispatchService.processNotificationDelivery(data.logId);
    await prisma.notificationJob
      .update({
        where: { id: data.jobRecordId },
        data: { status: 'COMPLETED', lastError: null },
      })
      .catch(() => {});
  } catch (err) {
    const errMsg = (err as Error).message || 'Delivery execution error';
    await prisma.notificationLog
      .update({
        where: { id: data.logId },
        data: {
          retryCount: attemptNumber,
          errorMessage: errMsg,
          status: attemptNumber >= 3 ? NotificationDeliveryStatus.FAILED : NotificationDeliveryStatus.RETRIED,
          ...(attemptNumber >= 3 ? { failedAt: new Date() } : {}),
        },
      })
      .catch(() => {});

    await prisma.notificationJob
      .update({
        where: { id: data.jobRecordId },
        data: {
          status: attemptNumber >= 3 ? 'DEAD_LETTER' : 'QUEUED',
          attempts: attemptNumber,
          lastError: errMsg,
        },
      })
      .catch(() => {});

    throw err;
  }
}

export async function enqueueChannelNotification(
  channel: CommunicationChannel,
  data: ChannelNotificationJobData
) {
  const queue = notificationQueues[channel];
  if (env.USE_IN_MEMORY_REDIS || !queue) {
    // Non-blocking background execution with automatic bounded retry in in-memory mode
    setImmediate(async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await executeNotificationJobWithTracking(data, attempt);
          return;
        } catch {
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
          }
        }
      }
    });
    return;
  }

  await queue.add(`send-${channel.toLowerCase()}`, data, { jobId: data.logId });
}
