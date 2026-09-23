import { nextJsConfig } from '@statter/core/eslint/next';

/** @type {import("eslint").Linter.Config} */
export default [
  ...nextJsConfig,
  {
    ignores: [
      '.next/**',
      'out/**',
      'dist/**',
      '.source/**',
      'content/docs/api/**',
      'next-env.d.ts',
      'eslint.config.mjs',
    ],
  },
];
