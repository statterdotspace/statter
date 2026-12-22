import 'dotenv/config';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createCliDeps } from './cli/create-cli-deps';
import { runCli } from './cli/run-cli';

const readStdin = async (): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Uint8Array));
  return Buffer.concat(chunks).toString('utf8');
};

async function main() {
  // Nest's own logger would print library errors that may carry connection details.
  Logger.overrideLogger(['error']);

  const exitCode = await runCli(process.argv.slice(2), createCliDeps(), {
    readStdin,
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
  });
  process.exit(exitCode);
}

if (require.main === module) {
  void main();
}
