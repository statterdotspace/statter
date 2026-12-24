import type { ConfigService } from '@nestjs/config';
import { EXIT } from '../constants/cli.constants';
import { CliFailure, type CliContext, type CliDatabase } from '../cli.types';
import { safeErrorCode } from '../../core/lib/safe-error-code';

export const withDatabase = async <T>(
  { deps }: CliContext,
  config: ConfigService,
  run: (db: CliDatabase) => Promise<T>
): Promise<T> => {
  let db: CliDatabase;
  try {
    db = await deps.openDatabase(config);
  } catch (error) {
    throw new CliFailure(
      EXIT.FAILURE,
      `Failed to connect to the database: ${safeErrorCode(error)}`
    );
  }
  try {
    return await run(db);
  } finally {
    await db.close().catch(() => undefined);
  }
};
