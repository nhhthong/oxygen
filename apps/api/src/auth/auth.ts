import {betterAuth} from 'better-auth';
import {prismaAdapter} from 'better-auth/adapters/prisma';
import type {PrismaClient} from '@prisma/client';

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_SECRET must be set in production');
  }
  return 'oxygen-dev-secret-change-me-32-chars';
}

export function createAuth(prisma: PrismaClient) {
  return betterAuth({
    database: prismaAdapter(prisma, {provider: 'postgresql'}),
    basePath: '/api/auth',
    secret: getAuthSecret(),
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3001',
    emailAndPassword: {
      enabled: true,
    },
  });
}
