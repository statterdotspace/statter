import { nextJsConfig } from '@statter/core/eslint/next';

/** @type {import("eslint").Linter.Config} */
export default [
  ...nextJsConfig,
  {
    ignores: ['.next/**', 'dist/**', 'next-env.d.ts', 'eslint.config.mjs', 'jest.config.ts'],
  },
  {
    // proprietary/ may be imported only from src/app/** (see docs/conventions.md)
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/app/**', 'src/proprietary/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/proprietary', '**/proprietary/**'],
              message: 'proprietary/ may be imported only from src/app/**.',
            },
          ],
        },
      ],
    },
  },
  {
    // proprietary/ slices import downwards only: never core features/ or widgets/ (@/proprietary/... is fine)
    files: ['src/proprietary/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features', '@/features/**', '@/widgets', '@/widgets/**'],
              message: 'proprietary/ may import only @/entities, @/shared and @/proprietary/....',
            },
          ],
        },
      ],
    },
  },
];
