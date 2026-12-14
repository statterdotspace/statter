import { parseArgs } from 'node:util';
import { CliUsageError } from '../cli.types';

type FlagSpec = Record<string, { type: 'string' | 'boolean' }>;

/** Reports only the fixed usage text: a rejected argument may be a secret that must not be echoed. */
export const parseFlags = <T extends FlagSpec>(args: string[], spec: T, usage: string) => {
  try {
    const { values, positionals } = parseArgs({
      args,
      options: spec,
      allowPositionals: true,
      strict: true,
    });
    if (positionals.length > 0) throw new Error('unexpected positional');
    return values as { [K in keyof T]?: T[K]['type'] extends 'boolean' ? boolean : string };
  } catch {
    throw new CliUsageError(usage);
  }
};
