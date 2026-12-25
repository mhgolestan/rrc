import { statusForError, type ApiError, type ErrorCode } from '@rrc/shared';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import type { z } from 'zod';

/** Throw from a handler to send an error envelope. */
export class HttpError extends Error {
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data, error: null });
}

export function sendError(
  res: Response,
  code: ErrorCode,
  message: string,
  details?: unknown,
): void {
  const error: ApiError = details === undefined ? { code, message } : { code, message, details };
  res.status(statusForError(code)).json({ data: null, error });
}

/** Validate req.params, req.query or req.body against a schema from @rrc/shared. */
export function parseRequest<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(
      'VALIDATION_FAILED',
      'The request is not valid.',
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
}

export const notFound: RequestHandler = (req, res) => {
  sendError(res, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    sendError(res, error.code, error.message, error.details);
    return;
  }
  if (error?.type === 'entity.parse.failed') {
    sendError(res, 'VALIDATION_FAILED', 'The request body is not valid JSON.');
    return;
  }
  console.error(error);
  sendError(res, 'INTERNAL', 'Something went wrong on our side.');
};
