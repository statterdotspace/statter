/** Rejects with `ETIMEDOUT` when the work takes longer than `ms`; the work itself is not cancelled. */
export const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })),
      ms
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};
