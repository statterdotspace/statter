// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { RequestContext } from '../../../core/types/request-context.types';
import { buildFrontendUrl } from '../lib/integration-context';
import {
  IntegrationCallbackErrorCode,
  isIntegrationCallbackErrorCode,
} from '../lib/integration-callback-error-code';

const STATUS_CODES: Record<number, IntegrationCallbackErrorCode> = {
  401: IntegrationCallbackErrorCode.UNAUTHORIZED,
  403: IntegrationCallbackErrorCode.FORBIDDEN,
};

const resolveCode = (exception: unknown): IntegrationCallbackErrorCode => {
  if (!(exception instanceof HttpException)) return IntegrationCallbackErrorCode.FAILED;

  const response = exception.getResponse();
  if (isIntegrationCallbackErrorCode(response)) return response;

  return STATUS_CODES[exception.getStatus()] ?? IntegrationCallbackErrorCode.FAILED;
};

@Catch()
export class IntegrationCallbackExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(IntegrationCallbackExceptionFilter.name);

  constructor(private readonly configService: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestContext>();
    const response = http.getResponse<Response>();

    const code = resolveCode(exception);

    if (!(exception instanceof HttpException)) {
      this.logger.error('Integration callback failed', exception);
    }

    const slug = request.workspace?.slug;
    const target = slug ? `${slug}/integrations?error=${code}` : `?integrationError=${code}`;
    response.redirect(buildFrontendUrl(this.configService, target));
  }
}
