import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { RequestContext } from '../../core/types/request-context.types';
import { buildFrontendUrl } from '../lib/integration-context';
import {
  IntegrationCallbackError,
  IntegrationCallbackErrorCode,
} from '../lib/integration-callback-error';

const STATUS_CODES: Record<number, IntegrationCallbackErrorCode> = {
  401: 'unauthorized',
  403: 'forbidden',
};

@Catch()
export class IntegrationCallbackExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(IntegrationCallbackExceptionFilter.name);

  constructor(private readonly configService: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestContext>();
    const response = http.getResponse<Response>();

    const code: IntegrationCallbackErrorCode =
      exception instanceof IntegrationCallbackError
        ? exception.code
        : exception instanceof HttpException
          ? (STATUS_CODES[exception.getStatus()] ?? 'failed')
          : 'failed';

    if (!(exception instanceof HttpException)) {
      this.logger.error('Integration callback failed', exception);
    }

    const slug = request.workspace?.slug;
    const target = slug ? `${slug}/integrations?error=${code}` : `?integrationError=${code}`;
    response.redirect(buildFrontendUrl(this.configService, target));
  }
}
