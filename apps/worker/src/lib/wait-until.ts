import { delay } from '@statter/utils';

const POLL_INTERVAL_MS = 100;

/** Waits for `isSettled()`, giving up after `timeoutMs`. Returns whether it settled. */
export const waitUntil = async (isSettled: () => boolean, timeoutMs: number): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;

  while (!isSettled() && Date.now() < deadline) {
    await delay(POLL_INTERVAL_MS);
  }

  return isSettled();
};
