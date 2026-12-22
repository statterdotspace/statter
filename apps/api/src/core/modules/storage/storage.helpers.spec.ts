import { buildPublicFileUrl } from './storage.helpers';

describe('buildPublicFileUrl', () => {
  it('keeps the AWS virtual-hosted URL by default', () => {
    expect(buildPublicFileUrl('users/1/a b.png', 'bkt', 'eu-central-1')).toBe(
      'https://bkt.s3.eu-central-1.amazonaws.com/users/1/a%20b.png'
    );
  });

  it('uses the public endpoint, with the bucket in the path for path-style storage', () => {
    expect(
      buildPublicFileUrl('users/1/a.png', 'bkt', 'r', {
        publicEndpoint: 'http://localhost:9000/',
        forcePathStyle: true,
      })
    ).toBe('http://localhost:9000/bkt/users/1/a.png');
  });

  it('uses the public endpoint as-is when it already maps to the bucket', () => {
    expect(
      buildPublicFileUrl('users/1/a.png', 'bkt', 'r', { publicEndpoint: 'https://cdn.example.com' })
    ).toBe('https://cdn.example.com/users/1/a.png');
  });
});

describe('buildPublicFileUrl with a public file base URL', () => {
  it('returns base/key without the bucket, whatever the path style', () => {
    expect(
      buildPublicFileUrl('users/1/a.png', 'bkt', 'auto', {
        publicFileBaseUrl: 'https://files.example.com',
        forcePathStyle: true,
      })
    ).toBe('https://files.example.com/users/1/a.png');
  });

  it('drops trailing slashes of the base', () => {
    expect(
      buildPublicFileUrl('users/1/a.png', 'bkt', 'auto', { publicFileBaseUrl: 'https://files.example.com//' })
    ).toBe('https://files.example.com/users/1/a.png');
  });

  it('wins over the public endpoint', () => {
    expect(
      buildPublicFileUrl('users/1/a.png', 'bkt', 'auto', {
        publicEndpoint: 'https://acc.r2.cloudflarestorage.com',
        publicFileBaseUrl: 'https://files.example.com',
      })
    ).toBe('https://files.example.com/users/1/a.png');
  });

  it('encodes every key segment', () => {
    expect(
      buildPublicFileUrl('users/1/a b#c.png', 'bkt', 'auto', { publicFileBaseUrl: 'https://f.example.com' })
    ).toBe('https://f.example.com/users/1/a%20b%23c.png');
  });

  it('treats an empty base as unset', () => {
    expect(buildPublicFileUrl('k.png', 'bkt', 'eu-west-1', { publicFileBaseUrl: '' })).toBe(
      'https://bkt.s3.eu-west-1.amazonaws.com/k.png'
    );
  });
});
