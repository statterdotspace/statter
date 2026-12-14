import { findSecretProblems } from '@statter/config';
import { apiSecretRules } from '../../core/lib/validate-environment';
import { EXIT, USAGE } from '../constants/cli.constants';
import { CliFailure, type CliCommand } from '../cli.types';
import { parseFlags } from '../lib/parse-flags';

/** Always checked as self-hosted: the point is to vet an operator's env before it is started. */
export const validateEnvCommand: CliCommand = async ({ args, deps, io }) => {
  parseFlags(args, {}, USAGE.validateEnv);

  const problems = findSecretProblems(apiSecretRules(deps.env));
  if (problems.length > 0) {
    throw new CliFailure(EXIT.FAILURE, problems.map((problem) => `- ${problem}`).join('\n'));
  }
  io.out('ok');
};
