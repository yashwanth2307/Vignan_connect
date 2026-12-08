import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client | null = null;
  private readonly bucket: string | undefined;

  constructor() {
    this.bucket = process.env.AWS_S3_BUCKET;
    const region = process.env.AWS_REGION || 'ap-south-1';
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (this.bucket && accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region,
        credentials: { accessKeyId, secretAccessKey },
      });
      this.logger.log(`AWS S3 storage active (bucket=${this.bucket}, region=${region})`);
    } else {
      this.logger.log('AWS S3 env vars not set; using local ./uploads disk fallback');
    }
  }

  isS3Enabled(): boolean {
    return Boolean(this.s3Client && this.bucket);
  }

  async uploadBuffer(
    folder: string,
    filename: string,
    buffer: Buffer,
    contentType = 'application/pdf',
  ): Promise<{ provider: 's3' | 'local'; key: string; url: string }> {
    const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${Date.now()}-${safeName}`;

    if (this.s3Client && this.bucket) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        }),
      );
      const signedUrl = await this.getPresignedDownloadUrl(key);
      return { provider: 's3', key, url: signedUrl };
    }

    const dir = path.join(process.cwd(), 'uploads', folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, path.basename(key));
    fs.writeFileSync(fullPath, buffer);
    return {
      provider: 'local',
      key,
      url: `/uploads/${folder}/${path.basename(key)}`,
    };
  }

  async getPresignedDownloadUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    if (!this.s3Client || !this.bucket) {
      return key.startsWith('/uploads/') ? key : `/uploads/${key}`;
    }
    return getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  }
}
