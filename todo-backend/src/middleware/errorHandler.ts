import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

import { config } from '../config/env';
import { AppError } from '../utils/errors';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource does not exist',
    },
  });
};

function zodDetails(error: ZodError): Array<{ field: string; message: string }> {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

// Body parsers and other middleware attach an HTTP status to their errors
// (for example 413 when the JSON body exceeds the size limit). Map those to
// structured client errors instead of letting them fall through to a 500.
function clientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const candidate = error as { status?: unknown; statusCode?: unknown };
  const status =
    typeof candidate.status === 'number'
      ? candidate.status
      : candidate.statusCode;

  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : undefined;
}

function clientErrorResponse(status: number): { code: string; message: string } {
  switch (status) {
    case 413:
      return {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The request body is too large',
      };
    case 415:
      return {
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'The request content type is not supported',
      };
    case 431:
      return {
        code: 'REQUEST_HEADER_FIELDS_TOO_LARGE',
        message: 'The request headers are too large',
      };
    default:
      return {
        code: 'BAD_REQUEST',
        message: 'The request could not be processed',
      };
  }
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data',
        details: zodDetails(error),
      },
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data',
        details: Object.values(error.errors).map((issue) => ({
          field: issue.path,
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: 'The provided id is invalid',
      },
    });
    return;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  ) {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'That username is already taken',
      },
    });
    return;
  }

  if (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as SyntaxError & { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'The request body contains invalid JSON',
      },
    });
    return;
  }

  const clientStatus = clientErrorStatus(error);
  if (clientStatus !== undefined) {
    res.status(clientStatus).json({ error: clientErrorResponse(clientStatus) });
    return;
  }

  console.error('Unhandled request error:', error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: config.isProduction
        ? 'An unexpected error occurred'
        : error instanceof Error
          ? error.message
          : 'An unexpected error occurred',
    },
  });
};
