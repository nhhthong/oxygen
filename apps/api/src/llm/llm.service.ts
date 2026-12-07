import {Injectable, type OnModuleInit} from '@nestjs/common';
import {LlmProvider, type LlmKeySettings, type SaveLlmKeyRequest} from '@oxygen-pm/shared';
import {createCipheriv, createDecipheriv, createHash, randomBytes} from 'node:crypto';
import {PrismaService} from '../prisma/prisma.service';

function getEncryptionKey(): Buffer {
  const raw = process.env.LLM_ENCRYPTION_KEY;
  if (!raw && process.env.NODE_ENV === 'production') {
    throw new Error('LLM_ENCRYPTION_KEY must be set in production');
  }
  return createHash('sha256')
    .update(raw || 'oxygen-dev-llm-encryption-key-change-me')
    .digest();
}

function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

function decryptSecret(ciphertext: string): string {
  const [ivB64, tagB64, dataB64] = ciphertext.split('.');
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Invalid encrypted key format');
  }
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

function toKeySettings(row: {provider: string; last4: string; baseUrl: string | null; model: string | null; updatedAt: Date} | null): LlmKeySettings {
  return {
    key: row
      ? {
          provider: LlmProvider.parse(row.provider),
          last4: row.last4,
          baseUrl: row.baseUrl,
          model: row.model,
          updatedAt: row.updatedAt.toISOString(),
        }
      : null,
  };
}

@Injectable()
export class LlmService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    getEncryptionKey();
  }

  async getKeySettings(workspaceId: string): Promise<LlmKeySettings> {
    const row = await this.prisma.workspaceLlmKey.findUnique({where: {workspaceId}});
    return toKeySettings(row);
  }

  async saveKey(workspaceId: string, body: SaveLlmKeyRequest): Promise<LlmKeySettings> {
    const data = {
      provider: body.provider,
      encryptedKey: encryptSecret(body.apiKey),
      last4: body.apiKey.slice(-4),
      baseUrl: body.provider === 'openai-compatible' ? body.baseUrl : null,
      model: body.model || null,
    };
    const saved = await this.prisma.workspaceLlmKey.upsert({
      where: {workspaceId},
      create: {workspaceId, ...data},
      update: data,
    });
    return toKeySettings(saved);
  }

  async deleteKey(workspaceId: string): Promise<void> {
    await this.prisma.workspaceLlmKey.deleteMany({where: {workspaceId}});
  }

  async getDecryptedKey(
    workspaceId: string,
  ): Promise<{provider: LlmProvider; apiKey: string; baseUrl: string | null; model: string | null} | null> {
    const row = await this.prisma.workspaceLlmKey.findUnique({where: {workspaceId}});
    if (!row) return null;
    return {
      provider: LlmProvider.parse(row.provider),
      apiKey: decryptSecret(row.encryptedKey),
      baseUrl: row.baseUrl,
      model: row.model,
    };
  }
}
