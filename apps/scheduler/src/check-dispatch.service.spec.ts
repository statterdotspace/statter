import { ConfigService } from '@nestjs/config';
import { workerConfig } from '@statter/config';
import { CheckJobPayload, INTERNAL_API_KEY_HEADER } from '@statter/utils';
import { CheckDispatchService } from './check-dispatch.service';

const mockPost = jest.fn();
const mockCreate = jest.fn(() => ({ post: mockPost }));
jest.mock('axios', () => ({
  __esModule: true,
  default: { create: (...args: unknown[]) => (mockCreate as (...a: unknown[]) => unknown)(...args) },
}));

const jobs = [{ id: 'a' }, { id: 'b' }] as unknown as CheckJobPayload[];

const setup = (endpoints: Record<string, string>) => {
  const values: Record<string, unknown> = {
    'worker.endpoints': endpoints,
    'app.internalApiKey': 'k'.repeat(32),
  };
  const config = {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => values[key],
  } as unknown as ConfigService;
  const service = new CheckDispatchService(config);
  const warn = jest.spyOn(service['logger'], 'warn').mockImplementation();

  return { service, warn };
};

describe('CheckDispatchService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    mockPost.mockReset();
    mockCreate.mockClear();
  });
  afterEach(() => {
    process.env = originalEnv;
  });

  it('POSTs the region batch to the worker and returns its ack', async () => {
    mockPost.mockResolvedValue({ data: { accepted: 1, rejected: 1 } });
    const { service } = setup({ stockholm: 'http://worker:4100' });

    const result = await service.dispatchRegion('stockholm', jobs);

    expect(mockPost).toHaveBeenCalledWith('http://worker:4100/internal/checks', {
      region: 'stockholm',
      jobs,
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({ [INTERNAL_API_KEY_HEADER]: 'k'.repeat(32) }),
      })
    );
    expect(result).toEqual({ accepted: 1, rejected: 1, dropped: 0 });
  });

  it('drops the jobs of a region without an endpoint and warns once', async () => {
    const { service, warn } = setup({ stockholm: 'http://worker:4100' });

    const first = await service.dispatchRegion('new-york', jobs);
    await service.dispatchRegion('new-york', jobs);

    expect(first).toEqual({ accepted: 0, rejected: 0, dropped: 2 });
    expect(mockPost).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('dispatches over the endpoints that worker.config builds from WORKER_ENDPOINTS', async () => {
    process.env = { ...originalEnv, WORKER_ENDPOINTS: 'stockholm=http://worker:4100/' };
    mockPost.mockResolvedValue({ data: { accepted: 2, rejected: 0 } });
    const { endpoints } = workerConfig();
    const { service } = setup(endpoints);

    // A raw string here used to turn into character indexes and drop every job.
    expect(Object.keys(endpoints)).toEqual(['stockholm']);
    expect(await service.dispatchRegion('stockholm', jobs)).toEqual({
      accepted: 2,
      rejected: 0,
      dropped: 0,
    });
    expect(mockPost).toHaveBeenCalledWith('http://worker:4100/internal/checks', expect.anything());
  });

  it('makes worker.config throw on a malformed WORKER_ENDPOINTS', () => {
    process.env = { ...originalEnv, WORKER_ENDPOINTS: 'http://worker:4100' };

    expect(() => workerConfig()).toThrow(/Invalid WORKER_ENDPOINTS/);
  });
});
