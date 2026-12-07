import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import {StorageService} from './storage';

function getS3Credentials() {
  const accessKeyId = process.env.S3_ACCESS_KEY;
  const secretAccessKey = process.env.S3_SECRET_KEY;
  if (accessKeyId && secretAccessKey) {
    return {accessKeyId, secretAccessKey};
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('S3_ACCESS_KEY and S3_SECRET_KEY must be set in production');
  }
  return {accessKeyId: 'minioadmin', secretAccessKey: 'minioadmin'};
}

/** Any S3-compatible service. The browser uploads to and downloads from it directly. */
export class S3Storage extends StorageService {
  readonly bucket = process.env.S3_BUCKET || 'oxygen';
  private readonly client: S3Client;
  private bucketReady: Promise<void> | null = null;

  constructor() {
    super();
    this.client = new S3Client({
      region: process.env.S3_REGION || 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || 'http://localhost:8333',
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: getS3Credentials(),
    });
  }

  private ensureBucket(): Promise<void> {
    if (!this.bucketReady) {
      this.bucketReady = (async () => {
        try {
          await this.client.send(new HeadBucketCommand({Bucket: this.bucket}));
        } catch {
          try {
            await this.client.send(new CreateBucketCommand({Bucket: this.bucket}));
          } catch (err) {
            // Re-check in case of concurrent creation; reset cache if still unavailable.
            try {
              await this.client.send(new HeadBucketCommand({Bucket: this.bucket}));
            } catch {
              this.bucketReady = null;
              throw err;
            }
          }
        }
      })();
    }
    return this.bucketReady;
  }

  async uploadUrl(objectKey: string, contentType: string): Promise<string> {
    await this.ensureBucket();
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, cmd, {expiresIn: 600});
  }

  async downloadUrl(objectKey: string): Promise<string> {
    const cmd = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
    });
    return getSignedUrl(this.client, cmd, {expiresIn: 900});
  }

  async size(objectKey: string): Promise<number | null> {
    try {
      const res = await this.client.send(new HeadObjectCommand({Bucket: this.bucket, Key: objectKey}));
      return res.ContentLength ?? 0;
    } catch {
      return null;
    }
  }

  async delete(objectKey: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({Bucket: this.bucket, Key: objectKey})).catch(() => {});
  }
}
