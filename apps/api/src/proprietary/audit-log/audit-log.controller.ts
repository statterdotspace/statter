// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { WorkspaceOrm } from '@statter/database';
import { toDto } from '@statter/utils';
import type { Response } from 'express';
import { Auth } from '../../auth/decorators/auth.decorator';
import { getAuditLogCapabilities } from '../../billing/helpers/get-audit-log-capabilities';
import { SWAGGER_TAGS } from '../../core/swagger/swagger.tags';
import { ApiWorkspaceScoped } from '../../core/swagger/swagger.decorators';
import { CurrentWorkspace } from '../../workspace/decorators/current-workspace.decorator';
import { getWorkspacePlan } from '../../workspace/helpers/workspace-entitlement';
import { WorkspaceExistsGuard } from '../../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../../workspace/guards/workspace-write.guard';
import { AuditLogService } from './audit-log.service';
import { ExportAuditLogsQueryDto } from './dto/request/export-audit-logs-query.dto';
import { ListAuditLogsQueryDto } from './dto/request/list-audit-logs-query.dto';
import { AuditLogCapabilitiesResponseDto } from './dto/response/audit-log-capabilities-response.dto';
import { AuditLogListMetaDto } from './dto/response/audit-log-list-response.dto';
import { AuditLogResponseDto } from './dto/response/audit-log-response.dto';
import { AuditLogPlanGuard } from './guards/audit-log-plan.guard';
import { buildAuditLogCsv, buildAuditLogFileName } from './helpers/audit-log-csv';

const EXPORT_LIMIT = 10000;

@ApiTags(SWAGGER_TAGS.AUDIT_LOG)
@ApiWorkspaceScoped()
@ApiExtraModels(AuditLogListMetaDto, AuditLogResponseDto)
@Controller('audit-logs')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard)
@Auth()
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get('capabilities')
  @ApiOperation({
    summary: 'Audit log capabilities',
    description: 'Whether the workspace plan includes audit logs, retention and export.',
  })
  @ApiOkResponse({ type: AuditLogCapabilitiesResponseDto })
  getCapabilities(@CurrentWorkspace() workspace: WorkspaceOrm) {
    return toDto(
      AuditLogCapabilitiesResponseDto,
      getAuditLogCapabilities(getWorkspacePlan(workspace))
    );
  }

  @Get()
  @UseGuards(WorkspaceWriteGuard, AuditLogPlanGuard)
  @ApiOperation({
    summary: 'List audit log entries',
    description: 'Paginated, newest first. Enterprise plan only.',
  })
  @ApiOkResponse({
    description: 'A page of entries plus pagination meta.',
    schema: {
      type: 'object',
      required: ['data', 'meta'],
      properties: {
        data: { type: 'array', items: { $ref: getSchemaPath(AuditLogResponseDto) } },
        meta: { $ref: getSchemaPath(AuditLogListMetaDto) },
      },
    },
  })
  async list(@CurrentWorkspace() workspace: WorkspaceOrm, @Query() query: ListAuditLogsQueryDto) {
    const result = await this.auditLogService.findManyByWorkspaceId(
      workspace.id,
      {
        action: query.action,
        userId: query.userId,
        search: query.search,
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
      },
      query.page,
      query.perPage,
      { sortBy: query.sortBy ?? 'createdAt', sortOrder: query.sortOrder ?? 'DESC' }
    );

    return {
      data: result.data.map((entry) => toDto(AuditLogResponseDto, entry)),
      meta: {
        page: query.page,
        perPage: query.perPage,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / query.perPage)),
      },
    };
  }

  @Get('export')
  @UseGuards(WorkspaceWriteGuard, AuditLogPlanGuard)
  @ApiOperation({
    summary: 'Export audit log entries',
    description: `CSV or JSON, newest first, capped at ${EXPORT_LIMIT} rows. Enterprise plan only.`,
  })
  @ApiProduces('text/csv', 'application/json')
  @ApiOkResponse({ description: 'CSV or JSON document.', schema: { type: 'string' } })
  async export(
    @CurrentWorkspace() workspace: WorkspaceOrm,
    @Query() query: ExportAuditLogsQueryDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const format = query.format ?? 'csv';

    const rows = await this.auditLogService.findManyForExport(
      workspace.id,
      {
        action: query.action,
        userId: query.userId,
        search: query.search,
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
      },
      EXPORT_LIMIT
    );

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${buildAuditLogFileName(format)}"`
    );

    if (format === 'json') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      return JSON.stringify(rows.map((row) => toDto(AuditLogResponseDto, row)));
    }

    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    return buildAuditLogCsv(rows);
  }
}
