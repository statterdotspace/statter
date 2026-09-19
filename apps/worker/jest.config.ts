import type { Config } from 'jest';

const config: Config = {
  displayName: 'worker',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['<rootDir>/src/**/*.(test|spec).ts'],
  transform: {
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.json',
      },
    ],
  },
  moduleNameMapper: {
    '^@statter/config$': '<rootDir>/../../packages/config/src/index.ts',
    '^@statter/utils$': '<rootDir>/../../packages/utils/src/index.ts',
    '^@statter/rabbitmq$': '<rootDir>/../../packages/rabbitmq/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
};

export default config;
