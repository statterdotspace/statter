import { NotImplementedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';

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
});
