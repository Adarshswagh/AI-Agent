import morgan from 'morgan';
import { env } from '../config/env';
import { logger } from '../utils/logger';

// Stream adapter for morgan to write through pino
const morganStream = {
  write: (message: string) => {
    logger.info(message.trim());
  },
};

export const requestLogger = morgan(
  env.NODE_ENV === 'production' ? 'combined' : ':method :url :status :res[content-length] - :response-time ms',
  { stream: morganStream }
);

