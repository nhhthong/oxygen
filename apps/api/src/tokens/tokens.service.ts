import {Injectable, NotFoundException} from '@nestjs/common';
import type {
  ApiErrorBody,
  ApiToken,
  ApiTokenList,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
} from '@oxygen-pm/shared';
import {createHash, randomBytes} from 'node:crypto';
import {PrismaService} from '../prisma/prisma.service';

function hashToken(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

@Injectable()
export class TokensService {
  constructor(private readonly prisma: PrismaService) {}

  async listTokens(userId: string): Promise<ApiTokenList> {
    const rows = await this.prisma.apiToken.findMany({
      where: {userId},
      orderBy: {createdAt: 'desc'},
    });
    return {
      tokens: rows.map(
        (r): ApiToken => ({
          id: r.id,
          name: r.name,
          prefix: r.prefix,
          createdAt: r.createdAt.toISOString(),
          lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
        }),
      ),
    };
  }

  async createToken(userId: string, body: CreateApiTokenRequest): Promise<CreateApiTokenResponse> {
    const secret = `oxy_${randomBytes(24).toString('hex')}`;
    const prefix = secret.slice(0, 8);
    const saved = await this.prisma.apiToken.create({
      data: {
        userId,
        name: body.name,
        prefix,
        tokenHash: hashToken(secret),
      },
    });
    return {
      token: {
        id: saved.id,
        name: saved.name,
        prefix: saved.prefix,
        createdAt: saved.createdAt.toISOString(),
        lastUsedAt: null,
      },
      secret,
    };
  }

  async revokeToken(userId: string, tokenId: string): Promise<void> {
    if (tokenId.includes('\0')) {
      throw new NotFoundException({code: 'token_not_found'} satisfies ApiErrorBody);
    }
    const deleted = await this.prisma.apiToken.deleteMany({
      where: {id: tokenId, userId},
    });
    if (deleted.count === 0) {
      throw new NotFoundException({code: 'token_not_found'} satisfies ApiErrorBody);
    }
  }

  async authenticateBearer(authHeader: string | undefined): Promise<string | null> {
    if (!authHeader) return null;
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    const secret = match?.[1]?.trim();
    if (!secret || !secret.startsWith('oxy_') || secret.includes('\0')) return null;

    const token = await this.prisma.apiToken.findUnique({
      where: {tokenHash: hashToken(secret)},
      select: {id: true, userId: true},
    });
    if (!token) return null;

    await this.prisma.apiToken.update({
      where: {id: token.id},
      data: {lastUsedAt: new Date()},
    });
    return token.userId;
  }
}
