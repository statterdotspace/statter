import {
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { StatusPageOrm } from '@statter/database';
import { toPaginatedDto } from '@statter/utils';
import { Auth } from '../auth/decorators/auth.decorator';
import { WorkspaceExistsGuard } from '../workspace/guards/workspace-exists.guard';
import { WorkspaceHeaderGuard } from '../workspace/guards/workspace-header.guard';
import { WorkspaceMemberGuard } from '../workspace/guards/workspace-member.guard';
import { WorkspaceWriteGuard } from '../workspace/guards/workspace-write.guard';
import { CurrentStatusPage } from './decorators/current-status-page.decorator';
import { ListStatusPageSubscribersQueryDto } from './dto/request/subscriber.dto';
import { StatusPageSubscriberResponseDto } from './dto/response/status-page-subscriber-response.dto';
import { StatusPageExistsGuard } from './guards/status-page-exists.guard';
import { StatusPageSubscriberService } from './services/status-page-subscriber.service';

/**
 * Operator-facing view of the subscriber list. Subscribers add and remove
 * themselves through the public endpoints; this exists so a team can audit the
 * list and remove an abusive entry.
 */
@Controller('status-pages/:statusPageId/subscribers')
@UseGuards(WorkspaceHeaderGuard, WorkspaceExistsGuard, WorkspaceMemberGuard, StatusPageExistsGuard)
@Auth()
export class StatusPageSubscriberController {
  constructor(private readonly subscriberService: StatusPageSubscriberService) {}

  @Get()
  async list(
    @Param('statusPageId', ParseUUIDPipe) _id: string,
    @CurrentStatusPage() statusPage: StatusPageOrm,
    @Query() query: ListStatusPageSubscribersQueryDto
  ) {
    const result = await this.subscriberService.findManyByPageId(statusPage.id, {
      page: query.page,
      perPage: query.perPage,
      channel: query.channel,
      status: query.status,
    });

    return toPaginatedDto(StatusPageSubscriberResponseDto, result);
  }

  @Delete(':subscriberId')
  @UseGuards(WorkspaceWriteGuard)
  async remove(
    @Param('statusPageId', ParseUUIDPipe) _pageId: string,
    @Param('subscriberId', ParseUUIDPipe) subscriberId: string,
    @CurrentStatusPage() statusPage: StatusPageOrm
  ) {
    const subscriber = await this.subscriberService.findByIdAndPageId(
      subscriberId,
      statusPage.id
    );

    if (!subscriber) {
      throw new NotFoundException('Subscriber not found');
    }

    await this.subscriberService.deleteById(subscriber.id);
    return { success: true };
  }
}
