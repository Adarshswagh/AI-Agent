import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  let statusCode = err.statusCode || 500;
  let clientMessage = err.message || 'Internal Server Error';
  let details = err.details;

  // 1. Clean Zod validation errors
  if (err instanceof ZodError) {
    statusCode = 400;
    clientMessage = err.issues.map((i) => i.message).join('. ') || 'Invalid request payload.';
    details = err.issues;
  }
  // 2. Clean Prisma errors so internal file paths and SQL/code snippets never leak to the UI
  else if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err.name?.startsWith('PrismaClient') ||
    clientMessage.includes('Invalid `prisma.')
  ) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        statusCode = 409;
        clientMessage = 'A record with these details already exists.';
      } else if (err.code === 'P2025') {
        statusCode = 404;
        clientMessage = 'The requested record was not found.';
      } else {
        statusCode = 500;
        clientMessage = 'Database schema or query error. Please ensure database migrations are synced.';
      }
    } else if (err instanceof Prisma.PrismaClientInitializationError) {
      statusCode = 503;
      clientMessage = 'Database server is currently unreachable. Please check your PostgreSQL service.';
    } else {
      statusCode = 500;
      clientMessage = 'A database error occurred while processing your request.';
    }
  }
  // 3. Sanitize unexpected 500 errors that contain filesystem paths
  else if (statusCode >= 500 && /[A-Za-z]:\\|\/src\/|node_modules/.test(clientMessage)) {
    clientMessage = 'An unexpected server error occurred. Please try again.';
  }

  logger.error(
    {
      err,
      statusCode,
      method: req.method,
      path: req.originalUrl,
    },
    `Request error: ${err.message}`
  );

  res.status(statusCode).json({
    success: false,
    error: {
      message: clientMessage,
      ...(details ? { details } : {}),
      ...(env.NODE_ENV === 'development' && statusCode < 500 ? { stack: err.stack } : {}),
    },
  });
}

