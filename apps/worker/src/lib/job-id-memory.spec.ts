import { describe, expect, it } from '@jest/globals';
import { createJobIdMemory } from './job-id-memory';

describe('createJobIdMemory', () => {
  it('takes on a job id it has not seen', () => {
    const memory = createJobIdMemory(10);

    expect(memory.remember('job-1')).toBe(true);
  });

  it('recognizes a redelivered job id', () => {
    const memory = createJobIdMemory(10);
    memory.remember('job-1');

    expect(memory.remember('job-1')).toBe(false);
  });

  it('keeps distinct job ids apart', () => {
    const memory = createJobIdMemory(10);

    expect(memory.remember('job-1')).toBe(true);
    expect(memory.remember('job-2')).toBe(true);
    expect(memory.size()).toBe(2);
  });

  it('forgets the oldest id once it is full', () => {
    const memory = createJobIdMemory(2);
    memory.remember('job-1');
    memory.remember('job-2');
    memory.remember('job-3');

    expect(memory.size()).toBe(2);
    // job-1 fell out of the window, so it would be taken on again.
    expect(memory.remember('job-1')).toBe(true);
    expect(memory.remember('job-3')).toBe(false);
  });

  it('never grows past its capacity', () => {
    const memory = createJobIdMemory(50);

    for (let i = 0; i < 500; i++) memory.remember(`job-${i}`);

    expect(memory.size()).toBe(50);
  });
});
