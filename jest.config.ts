import type { Config } from 'jest';

const config: Config = {
  projects: [
    '<rootDir>/apps/web/jest.config.ts',
    '<rootDir>/apps/api/jest.config.ts',
  ],
};

export default config;
