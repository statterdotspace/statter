import { registerAs } from '@nestjs/config';

export default registerAs('storage', () => ({
  bucket: process.env['AWS_S3_BUCKET'] ?? '',
  region: process.env['AWS_REGION'] ?? '',
  accessKeyId: process.env['AWS_ACCESS_KEY_ID'] ?? '',
  secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY'] ?? '',
  presignedExpiresIn: Number(process.env['AWS_PRESIGNED_EXPIRES_IN'] ?? 900),
  // S3-compatible storage (MinIO, R2, …). Empty endpoint = AWS S3.
  endpoint: process.env['AWS_ENDPOINT'] ?? '',
  // Browser-facing base URL for uploaded files; falls back to the AWS virtual-hosted URL.
  publicEndpoint: process.env['AWS_PUBLIC_ENDPOINT'] ?? '',
  // Where files are read can differ from where they are written: R2 signs only on its S3 host
  // but serves anonymous reads only from a custom domain; the same goes for S3 behind a CDN.
  publicFileBaseUrl: process.env['AWS_PUBLIC_FILE_BASE_URL'] ?? '',
  forcePathStyle: process.env['AWS_FORCE_PATH_STYLE'] === 'true',
}));
