import type { ConfigService } from '@nestjs/config';
import { EXIT } from '../constants/cli.constants';
import { CliFailure, type CliContext } from '../cli.types';

export const loadConfigOrFail = async ({ deps }: CliContext): Promise<ConfigService> => {
  try {
    return await deps.loadConfig();
  } catch (error) {
    // Config factories only throw parse errors that name the variable, never its value.
    throw new CliFailure(
      EXIT.CONFIG,
      `Invalid configuration: ${error instanceof Error ? error.message : 'unknown'}`
    );
  }
};
