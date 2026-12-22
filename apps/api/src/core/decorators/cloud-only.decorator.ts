import { applyDecorators, UseGuards } from '@nestjs/common';
import { CloudOnlyGuard } from '../guards/cloud-only.guard';

export const CloudOnly = () => applyDecorators(UseGuards(CloudOnlyGuard));
