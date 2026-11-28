import type { ErrorRequestHandler } from 'express';
import { env } from '../config/env.js';

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  void next;
  const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
  if (env.NODE_ENV !== 'test') console.error({ requestId: req.requestId, error });
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected error occurred.' : message,
      requestId: req.requestId,
    },
  });
};
