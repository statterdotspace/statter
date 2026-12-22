// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { Type } from '@nestjs/common';
import { AuditLogModule } from './audit-log/audit-log.module';
import { IntegrationsModule } from './integrations/integrations.module';

/** The only entry point from the core into `proprietary/`. */
export const ENTERPRISE_MODULES: Type<unknown>[] = [AuditLogModule, IntegrationsModule];
