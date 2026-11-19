export const isString = (value: unknown): value is string => typeof value === 'string';

export const isNumber = (value: unknown): value is number => typeof value === 'number';

export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export const isFunction = (value: unknown): value is (...args: unknown[]) => unknown =>
  typeof value === 'function';

export const isUndefined = (value: unknown): value is undefined => typeof value === 'undefined';

export const isNull = (value: unknown): value is null => value === null;

export const isSymbol = (value: unknown): value is symbol => typeof value === 'symbol';

export const isBigInt = (value: unknown): value is bigint => typeof value === 'bigint';

export const isEmpty = (value: unknown): boolean => value === null || value === undefined;
