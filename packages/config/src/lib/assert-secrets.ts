export interface SecretRule {
  name: string;
  value: string | undefined;
  optional?: boolean;
  minLength?: number;
  validate?: (value: string) => string | null;
}

const WEAK_EXACT = new Set(['secret', 'password', 'changeme', 'default', 'test', 'example']);
const WEAK_FRAGMENTS = ['change-me', 'change_me', 'changeme'];

export const isPlaceholderSecret = (value: string): boolean => {
  const formattedValue = value.trim().toLowerCase();
  return (
    formattedValue === '' ||
    WEAK_EXACT.has(formattedValue) ||
    WEAK_FRAGMENTS.some((fragment) => formattedValue.includes(fragment))
  );
};

const MIN_DISTINCT = 8;

const isLowVariety = (items: ArrayLike<string | number>): boolean =>
  new Set(Array.from(items)).size < MIN_DISTINCT;

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export const checkBase64Key = (value: string, bytes: number): string | null => {
  if (!BASE64_PATTERN.test(value)) {
    return `must be ${bytes} bytes, base64-encoded`;
  }

  const decoded = Buffer.from(value, 'base64');
  if (decoded.length !== bytes) {
    return `must be ${bytes} bytes, base64-encoded`;
  }

  if (isLowVariety(decoded)) {
    return 'is a trivial key (repeated bytes); generate a random one';
  }

  return null;
};

export const findSecretProblems = (rules: SecretRule[]): string[] => {
  const problems: string[] = [];

  for (const rule of rules) {
    const value = rule.value?.trim();
    if (!value) {
      if (!rule.optional) problems.push(`${rule.name} is not set`);
      continue;
    }
    if (isPlaceholderSecret(value)) {
      problems.push(`${rule.name} is a placeholder or a well-known weak value`);
      continue;
    }
    if (rule.minLength && value.length < rule.minLength) {
      problems.push(`${rule.name} must be at least ${rule.minLength} characters`);
      continue;
    }
    if (rule.minLength && isLowVariety(value)) {
      problems.push(`${rule.name} is too repetitive; generate a random value`);
      continue;
    }
    const formatProblem = rule.validate?.(value);
    if (formatProblem) problems.push(`${rule.name} ${formatProblem}`);
  }

  return problems;
};

export const validateSecrets = (rules: SecretRule[]): void => {
  const problems = findSecretProblems(rules);
  if (problems.length === 0) return;

  throw new Error(
    `Refusing to start with insecure configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`
  );
};
