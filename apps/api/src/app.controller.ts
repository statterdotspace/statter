import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SWAGGER_TAGS } from './core/swagger/swagger.tags';

@ApiTags(SWAGGER_TAGS.HEALTH)
@Controller()
export class AppController {
  @Get('health')
  @ApiOperation({
    summary: 'Health check',
    description: 'Liveness probe. Always returns `{ status: "ok" }` when the API is reachable.',
  })
  @ApiOkResponse({
    description: 'The API is up.',
    schema: {
      type: 'object',
      properties: { status: { type: 'string', example: 'ok' } },
    },
  })
  getData() {
    return { status: 'ok' };
  }
}
