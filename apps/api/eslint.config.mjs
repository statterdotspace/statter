import { nestJsConfig } from '@statter/core/eslint/nest';

/** @type {import("eslint").Linter.Config} */
export default [
  ...nestJsConfig,
  {
    ignores: ['dist/**', 'eslint.config.mjs', 'jest.config.ts', 'jest.setup.ts'],
  },
  {
    // proprietary/ may be imported only from app.module.ts (see docs/conventions.md)
    files: ['src/**/*.ts'],
    ignores: ['src/app.module.ts', 'src/proprietary/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/proprietary', '**/proprietary/**'],
              message: 'proprietary/ may be imported only from app.module.ts.',
            },
          ],
        },
      ],
    },
  },
];
