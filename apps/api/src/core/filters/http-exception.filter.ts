import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { isString } from 'class-validator';
import { Request, Response } from 'express';
import { isProviderError, isUnsafeUrlError } from '../lib/safe-http';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const isProduction = process.env.NODE_ENV === 'production';

    const outward =
      exception instanceof HttpException &&
      !isProviderError(exception) &&
      !isUnsafeUrlError(exception)
        ? exception
        : null;

    const statusCode = outward
      ? outward.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const error = outward ? outward.getResponse() : null;

    const fallbackMessage =
      !isProduction && exception instanceof Error
        ? exception.message
        : 'Internal server error';

    const message = isString(error)
      ? error
      : ((error as Error)?.message ?? fallbackMessage);

    response.status(statusCode).json({
      statusCode,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
    });
  }
}
