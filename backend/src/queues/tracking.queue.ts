import { Queue, Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { IngestionEventDto } from '../modules/tracking/tracking.types';
import { trackingService } from '../modules/tracking/tracking.service';

export interface TrackingJobData {
  events: IngestionEventDto[];
  clientOrigin?: string;
}

export const TRACKING_QUEUE_NAME = 'event-ingestion';

export let trackingQueue: Queue<TrackingJobData> | null = null;
export let trackingWorker: Worker<TrackingJobData> | null = null;

if (!env.USE_IN_MEMORY_REDIS) {
  trackingQueue = new Queue<TrackingJobData>(TRACKING_QUEUE_NAME, {
    connection: redisConfig,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  trackingWorker = new Worker<TrackingJobData>(
    TRACKING_QUEUE_NAME,
    async (job: Job<TrackingJobData>) => {
      const { events, clientOrigin } = job.data;
      if (events.length === 1) {
        await trackingService.persistEvent(events[0], clientOrigin);
      } else {
        await trackingService.persistBatch(events, clientOrigin);
      }
    },
    {
      connection: redisConfig,
      concurrency: 5,
    }
  );

  trackingWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Tracking worker job failed');
  });
}

export async function enqueueTrackingEvents(
  events: IngestionEventDto[],
  clientOrigin?: string
): Promise<{ queued: boolean; total: number }> {
  if (env.USE_IN_MEMORY_REDIS || !trackingQueue) {
    if (events.length === 1) {
      await trackingService.persistEvent(events[0], clientOrigin);
    } else {
      await trackingService.persistBatch(events, clientOrigin);
    }
    return { queued: false, total: events.length };
  }

  await trackingQueue.add('ingest-events', { events, clientOrigin });
  return { queued: true, total: events.length };
}
