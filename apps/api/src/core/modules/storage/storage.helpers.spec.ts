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
