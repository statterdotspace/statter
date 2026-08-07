import type { Config } from 'jest';

const config: Config = {
  displayName: 'api',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['<rootDir>/src/**/*.(test|spec).ts'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transform: {
    '^.+\\.(t|j)s$': [
      '@swc/jest',
      {
        swcrc: false,
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true, decoratorMetadata: false },
          target: 'es2021',
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@statter/database$': '<rootDir>/../../libs/database/src/index.ts',
    '^@statter/config$': '<rootDir>/../../libs/config/src/index.ts',
    '^@statter/utils$': '<rootDir>/../../libs/utils/src/index.ts',
    '^@statter/rabbitmq$': '<rootDir>/../../libs/rabbitmq/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
};

export default config;
