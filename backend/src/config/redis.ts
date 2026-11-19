import Redis, { type RedisOptions } from 'ioredis';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RedisMock = require('ioredis-mock');
import { env } from './env';
import { logger } from '../utils/logger';

export const redisConfig: RedisOptions = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
  retryStrategy(times) {
    if (times > 2) {
      return null;
    }
    return 500;
  },
};

let clientInstance: Redis;
let isMock = false;

if (env.USE_IN_MEMORY_REDIS) {
  logger.info('Using in-memory Redis mock (no Docker or external Redis required)');
  clientInstance = new RedisMock();
  isMock = true;
} else {
  clientInstance = new Redis(redisConfig);

  clientInstance.on('connect', () => {
    logger.info('External Redis server connected successfully');
  });

  clientInstance.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis connection error (fallback available)');
  });
}

export const redisClient = clientInstance;

export async function checkRedisConnection(): Promise<string> {
  if (isMock) {
    return 'connected (in-memory mode)';
  }
  try {
    if (redisClient.status !== 'ready' && redisClient.status !== 'connecting') {
      await redisClient.connect();
    }
    const ping = await redisClient.ping();
    return ping === 'PONG' ? 'connected (standalone)' : 'disconnected';
  } catch {
    return 'disconnected';
  }
}
