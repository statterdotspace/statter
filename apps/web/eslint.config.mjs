import { nextJsConfig } from '@statter/core/eslint/next';

/** @type {import("eslint").Linter.Config} */
export default [
  ...nextJsConfig,
  {
    ignores: ['.next/**', 'dist/**', 'next-env.d.ts', 'eslint.config.mjs', 'jest.config.ts'],
  },
];
