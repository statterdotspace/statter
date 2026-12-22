import { parseWorkerEndpoints } from './worker-endpoints';

describe('parseWorkerEndpoints', () => {
  it.each([undefined, '', '   ', ' , ,'])('returns {} for %p', (raw) => {
    expect(parseWorkerEndpoints(raw)).toEqual({});
  });

  it('parses one region', () => {
    expect(parseWorkerEndpoints('eu=http://worker:4100')).toEqual({ eu: 'http://worker:4100' });
  });

  it('parses several regions', () => {
    expect(parseWorkerEndpoints('eu=http://worker:4100,us=https://203.0.113.10:4100')).toEqual({
      eu: 'http://worker:4100',
      us: 'https://203.0.113.10:4100',
    });
  });

  it('trims whitespace and lowercases the region', () => {
    expect(parseWorkerEndpoints(' EU = http://worker:4100 , Us-East=http://b:1 ')).toEqual({
      eu: 'http://worker:4100',
      'us-east': 'http://b:1',
    });
  });

  it('strips trailing slashes', () => {
    expect(parseWorkerEndpoints('eu=http://worker:4100/,us=http://b:1//')).toEqual({
      eu: 'http://worker:4100',
      us: 'http://b:1',
    });
  });

  it('ignores empty items', () => {
    expect(parseWorkerEndpoints(',eu=http://worker:4100,,')).toEqual({ eu: 'http://worker:4100' });
  });

  it('rejects a duplicate region', () => {
    expect(() => parseWorkerEndpoints('eu=http://a:1,EU=http://b:1')).toThrow(/more than once/);
  });

  it.each([
    ['no separator', 'http://worker:4100'],
    ['empty region', '=http://worker:4100'],
    ['empty url', 'eu='],
    ['not a url', 'eu=worker:4100'],
    ['non-http scheme', 'eu=ftp://worker:4100'],
    ['query', 'eu=http://worker:4100?x=1'],
    ['hash', 'eu=http://worker:4100#a'],
    ['credentials', 'eu=http://user:pw@worker:4100'],
    ['bad region chars', 'e u=http://worker:4100'],
    ['region starting with a digit', '1eu=http://worker:4100'],
  ])('rejects %s', (_name, raw) => {
    expect(() => parseWorkerEndpoints(raw)).toThrow(
      `Invalid WORKER_ENDPOINTS entry "${raw}": expected region=http(s)://host:port`
    );
  });
});
