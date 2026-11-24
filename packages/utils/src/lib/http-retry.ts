import { isEmpty, isNumber, isString } from './type-guards';

export interface HttpFailure {
  status?: number;
  message: string;
  body?: string;
}

/** 4xx repeats identically; a missing status means no response arrived. */
export const isRetryableHttpStatus = (status: number | undefined): boolean =>
  status === undefined || status >= 500;

export const describeHttpFailure = (error: unknown): HttpFailure => {
  const response = (error as { response?: { status?: unknown; data?: unknown } } | null)?.response;
  const status = isNumber(response?.status) ? response.status : undefined;
  const data = response?.data;
  const message = error instanceof Error ? error.message : String(error);

  if (isEmpty(data)) return { status, message };

  return { status, message, body: isString(data) ? data : JSON.stringify(data) };
};

export const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
