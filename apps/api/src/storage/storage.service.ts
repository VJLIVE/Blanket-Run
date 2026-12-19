import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';

export interface StoredFile {
  body: Buffer;
  contentType?: string;
}

interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredFile | null>;
  delete(key: string): Promise<void>;
}

class LocalStorageDriver implements StorageDriver {
  private readonly baseDir: string;

  constructor(uploadDir: string) {
    this.baseDir = resolve(process.cwd(), uploadDir);
  }

  private pathFor(key: string): string {
    const target = resolve(this.baseDir, key);
    if (!target.startsWith(this.baseDir)) {
      throw new Error('Invalid storage key');
    }
    return target;
  }

  async put(key: string, body: Buffer): Promise<void> {
    const target = this.pathFor(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, body);
  }

  async get(key: string): Promise<StoredFile | null> {
    try {
      const body = await readFile(this.pathFor(key));
      return { body };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.pathFor(key));
    } catch {
      // Deleting a missing file is a no-op.
    }
  }
}

class S3StorageDriver implements StorageDriver {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    const accessKeyId = config.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('S3_SECRET_ACCESS_KEY');
    this.client = new S3Client({
      region: config.getOrThrow<string>('S3_REGION'),
      ...(config.get<string>('S3_ENDPOINT')
        ? { endpoint: config.get<string>('S3_ENDPOINT'), forcePathStyle: true }
        : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
      }),
    );
  }

  async get(key: string): Promise<StoredFile | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!result.Body) {
        return null;
      }
      const bytes = await result.Body.transformToByteArray();
      return { body: Buffer.from(bytes), contentType: result.ContentType };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export const ALLOWED_IMAGE_TYPES = Object.keys(MIME_EXTENSIONS);

@Injectable()
export class StorageService {
  private readonly driver: StorageDriver;

  constructor(config: ConfigService) {
    const driverName = config.get<string>('STORAGE_DRIVER') ?? 'local';
    if (driverName === 's3') {
      this.driver = new S3StorageDriver(config);
    } else {
      this.driver = new LocalStorageDriver(config.get<string>('UPLOAD_DIR') ?? './uploads');
    }
  }

  extensionFor(mimeType: string): string {
    const extension = MIME_EXTENSIONS[mimeType];
    if (!extension) {
      throw new Error(`Unsupported image type: ${mimeType}`);
    }
    return extension;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.driver.put(key, body, contentType);
  }

  async get(key: string): Promise<StoredFile | null> {
    return this.driver.get(key);
  }

  async delete(key: string): Promise<void> {
    await this.driver.delete(key);
  }
}
