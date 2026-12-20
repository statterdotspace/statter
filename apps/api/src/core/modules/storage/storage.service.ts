import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotImplementedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { buildObjectKey, buildPublicFileUrl } from './storage.helpers';
import { GenerateUploadUrlInput, UploadUrlPayload } from './types';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  private readonly bucket: string;
  private readonly expiresIn: number;
  private readonly region: string;

  private readonly publicEndpoint: string;
  private readonly publicFileBaseUrl: string;
  private readonly forcePathStyle: boolean;

  private readonly client: S3Client | null;

  constructor(private readonly configService: ConfigService) {
    this.bucket = this.configService.getOrThrow<string>('storage.bucket');
    this.expiresIn = this.configService.getOrThrow<number>('storage.presignedExpiresIn');
    this.region = this.configService.get<string>('storage.region') || 'us-east-1';
    this.publicEndpoint = this.configService.get<string>('storage.publicEndpoint') ?? '';
    this.publicFileBaseUrl = this.configService.get<string>('storage.publicFileBaseUrl') ?? '';
    this.forcePathStyle = !!this.configService.get<boolean>('storage.forcePathStyle');

    const accessKeyId = this.configService.get<string>('storage.accessKeyId');
    const secretAccessKey = this.configService.get<string>('storage.secretAccessKey');

    // Uploads are optional on a self-hosted instance: no bucket or keys, no client.
    this.client =
      this.bucket && accessKeyId && secretAccessKey
        ? new S3Client({
            region: this.region,
            // Only presigning happens here, so the signed host must be the one the browser
            // uses: the public endpoint when there is one.
            endpoint:
              this.publicEndpoint || this.configService.get<string>('storage.endpoint') || undefined,
            forcePathStyle: this.forcePathStyle,
            credentials: { accessKeyId, secretAccessKey },
          })
        : null;
  }

  get isEnabled(): boolean {
    return this.client !== null;
  }

  public async generatePresignedUploadUrl(input: GenerateUploadUrlInput): Promise<UploadUrlPayload> {
    if (!this.client) {
      throw new NotImplementedException('File uploads are not configured on this instance.');
    }

    const objectKey = buildObjectKey(input.ownerPath, input.fileName);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: input.contentType,
    });

    try {
      const uploadUrl = await getSignedUrl(this.client, command, {
        expiresIn: this.expiresIn,
      });

      return {
        uploadUrl,
        fileUrl: buildPublicFileUrl(objectKey, this.bucket, this.region, {
          publicEndpoint: this.publicEndpoint,
          publicFileBaseUrl: this.publicFileBaseUrl,
          forcePathStyle: this.forcePathStyle,
        }),
        expiresIn: this.expiresIn,
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned upload URL: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      throw new InternalServerErrorException('Failed to generate upload URL.');
    }
  }
}
