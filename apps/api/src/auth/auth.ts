import {betterAuth} from 'better-auth';
import {prismaAdapter} from 'better-auth/adapters/prisma';
import type {PrismaClient} from '@prisma/client';
import type {MailService} from '../mail/mail.service';

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_SECRET must be set in production');
  }
  return 'oxygen-dev-secret-change-me-32-chars';
}

function getWebBaseUrl(): string {
  return (process.env.WEB_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function createAuth(prisma: PrismaClient, mail: MailService) {
  const socialProviders: Record<string, {clientId: string; clientSecret: string}> = {};
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    };
  }
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    };
  }

  return betterAuth({
    database: prismaAdapter(prisma, {provider: 'postgresql'}),
    basePath: '/api/auth',
    secret: getAuthSecret(),
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3001',
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({user, token}) {
        const resetUrl = `${getWebBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
        await mail.send({
          to: user.email,
          subject: 'Reset your Oxygen password',
          text: `Reset your Oxygen password by opening this link: ${resetUrl}`,
        });
      },
    },
    // A callback whose state is lost or expired has no errorCallbackURL: send it to the login page too.
    onAPIError: {errorURL: '/login'},
    ...(Object.keys(socialProviders).length > 0 ? {socialProviders} : {}),
  });
}
