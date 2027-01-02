import type { ErrorRequestHandler, RequestHandler } from 'express';

export const notFound: RequestHandler = (request, response) => {
  response.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${request.method} ${request.originalUrl}`,
    },
  });
};

type HttpError = Error & { status?: number; code?: string };

export const errorHandler: ErrorRequestHandler = (error: HttpError, _request, response, _next) => {
  const status = error.status || 500;
  const payload: { error: { code: string; message: string; details?: string } } = {
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: status === 500 ? 'An unexpected error occurred.' : error.message,
    },
  };
  if (status === 500) payload.error.code = 'INTERNAL_ERROR';
  response.status(status).json(payload);
};
