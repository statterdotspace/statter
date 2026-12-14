import type { CliIo } from '../cli.types';

export const readStdinLine = async (io: CliIo): Promise<string> => {
  const input = await io.readStdin();
  return input.split(/\r?\n/, 1)[0] ?? '';
};
