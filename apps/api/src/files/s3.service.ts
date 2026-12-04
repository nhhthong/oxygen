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
import {Injectable} from '@nestjs/common';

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

@Injectable()
export class S3Service {
  readonly bucket = process.env.S3_BUCKET || 'oxygen';
  private readonly client: S3Client;
  private bucketReady: Promise<void> | null = null;

  constructor() {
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

  async presignUpload(objectKey: string, contentType: string): Promise<string> {
    await this.ensureBucket();
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, cmd, {expiresIn: 600});
  }

  async presignDownload(objectKey: string): Promise<string> {
    const cmd = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
    });
    return getSignedUrl(this.client, cmd, {expiresIn: 900});
  }

  async headObject(objectKey: string): Promise<{sizeBytes: number} | null> {
    try {
      const res = await this.client.send(new HeadObjectCommand({Bucket: this.bucket, Key: objectKey}));
      return {sizeBytes: res.ContentLength ?? 0};
    } catch {
      return null;
    }
  }

  async deleteObject(objectKey: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({Bucket: this.bucket, Key: objectKey})).catch(() => {});
  }
}
