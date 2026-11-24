/**
 * Remembers jobs already taken on. A dispatch that timed out is retried, so the same
 * batch can arrive twice and would otherwise be checked twice.
 */
export interface JobIdMemory {
  remember(jobId: string): boolean;
  size(): number;
}

export const createJobIdMemory = (capacity: number): JobIdMemory => {
  const limit = Math.max(1, capacity);
  const seen = new Set<string>();
  const order: string[] = [];

  return {
    remember: (jobId: string): boolean => {
      if (seen.has(jobId)) return false;

      seen.add(jobId);
      order.push(jobId);

      if (order.length > limit) {
        const forgotten = order.shift();
        if (forgotten !== undefined) seen.delete(forgotten);
      }

      return true;
    },
    size: () => seen.size,
  };
};
