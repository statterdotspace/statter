import { NotImplementedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageService } from './storage.service';

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(),
  PutObjectCommand: jest.fn(),
}));
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://signed.example/put'),
}));

const serviceWith = (values: Record<string, unknown>) =>
  new StorageService({
    get: (key: string) => values[key],
    getOrThrow: (key: string) => values[key],
  } as unknown as ConfigService);

describe('StorageService', () => {
  it('is disabled and answers 501 without a bucket and keys', async () => {
    const service = serviceWith({ 'storage.bucket': '', 'storage.presignedExpiresIn': 300 });

    expect(service.isEnabled).toBe(false);
    await expect(
      service.generatePresignedUploadUrl({ ownerPath: 'u', fileName: 'a.png', contentType: 'image/png' })
    ).rejects.toThrow(NotImplementedException);
  });

  it('is enabled with a bucket and keys', () => {
    const service = serviceWith({
      'storage.bucket': 'bkt',
      'storage.region': 'eu-central-1',
      'storage.accessKeyId': 'id',
      'storage.secretAccessKey': 'key',
      'storage.presignedExpiresIn': 300,
    });

    expect(service.isEnabled).toBe(true);
  });

  describe('file links and the signing host', () => {
    const base = {
      'storage.bucket': 'bkt',
      'storage.region': 'auto',
      'storage.accessKeyId': 'id',
      'storage.secretAccessKey': 'key',
      'storage.presignedExpiresIn': 300,
    };
    const input = { ownerPath: 'users/1', fileName: 'a.png', contentType: 'image/png' };
    const signedEndpoint = () => (S3Client as unknown as jest.Mock).mock.calls.at(-1)[0].endpoint;

    beforeEach(() => (S3Client as unknown as jest.Mock).mockClear());

    it('without a file base URL keeps the AWS link and signs on the default host', async () => {
      const { fileUrl } = await serviceWith({ ...base, 'storage.region': 'eu-central-1' }).generatePresignedUploadUrl(input);

      expect(fileUrl).toMatch(/^https:\/\/bkt\.s3\.eu-central-1\.amazonaws\.com\/users\/1\/[\w-]+-a\.png$/);
      expect(signedEndpoint()).toBeUndefined();
    });

    it('without a file base URL keeps the path-style link on the public endpoint', async () => {
      const { fileUrl } = await serviceWith({
        ...base,
        'storage.endpoint': 'http://minio:9000',
        'storage.publicEndpoint': 'https://s3.example.com/',
        'storage.forcePathStyle': true,
      }).generatePresignedUploadUrl(input);

      expect(fileUrl).toMatch(/^https:\/\/s3\.example\.com\/bkt\/users\/1\//);
      expect(signedEndpoint()).toBe('https://s3.example.com/');
    });

    it('links to the file base URL while signing stays on the S3 endpoint', async () => {
      const { fileUrl, uploadUrl } = await serviceWith({
        ...base,
        'storage.endpoint': 'https://acc.r2.cloudflarestorage.com',
        'storage.publicFileBaseUrl': 'https://files.example.com/',
        'storage.forcePathStyle': true,
      }).generatePresignedUploadUrl(input);

      expect(fileUrl).toMatch(/^https:\/\/files\.example\.com\/users\/1\/[\w-]+-a\.png$/);
      expect(signedEndpoint()).toBe('https://acc.r2.cloudflarestorage.com');
      expect(uploadUrl).toBe('https://signed.example/put');
      expect(getSignedUrl).toHaveBeenCalled();
    });

    it('the file base URL wins over the public endpoint but does not change the signing host', async () => {
      const { fileUrl } = await serviceWith({
        ...base,
        'storage.endpoint': 'https://acc.r2.cloudflarestorage.com',
        'storage.publicEndpoint': 'https://s3.example.com',
        'storage.publicFileBaseUrl': 'https://files.example.com',
      }).generatePresignedUploadUrl(input);

      expect(fileUrl.startsWith('https://files.example.com/users/1/')).toBe(true);
      expect(signedEndpoint()).toBe('https://s3.example.com');
    });
  });
});
