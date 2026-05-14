import { nestJsConfig } from '@statter/core/eslint/nest';

/** @type {import("eslint").Linter.Config} */
export default [
  ...nestJsConfig,
  {
    ignores: ['dist/**', 'eslint.config.mjs', 'jest.config.ts', 'jest.setup.ts'],
  },
];
