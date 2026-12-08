import {Injectable} from '@nestjs/common';
import type {Session, WorkspaceRole} from '@oxygen-pm/shared';
import type {IncomingHttpHeaders} from 'node:http';
import {MailService} from '../mail/mail.service';
import {PrismaService} from '../prisma/prisma.service';
import {createAuth} from './auth';

export function toWebHeaders(headers: IncomingHttpHeaders): Headers {
  const out = new Headers();
  for (const [key, value] of Object.entries(headers)) {
    if (Array.isArray(value)) {
      for (const item of value) out.append(key, item);
    } else if (value !== undefined) {
      out.set(key, value);
    }
  }
  return out;
}

@Injectable()
export class AuthService {
  readonly auth: ReturnType<typeof createAuth>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {
    this.auth = createAuth(this.prisma, this.mail);
  }

  async getSessionUser(headers: IncomingHttpHeaders) {
    const result = await this.auth.api.getSession({headers: toWebHeaders(headers)});
    if (!result?.user) return null;
    return {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
    };
  }

  async buildSession(userId: string): Promise<Session> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {id: userId},
      select: {
        id: true,
        name: true,
        email: true,
        workspaceMembers: {
          select: {
            role: true,
            workspace: {select: {slug: true, name: true}},
          },
          orderBy: {createdAt: 'asc'},
        },
      },
    });
    return {
      user: {id: user.id, name: user.name, email: user.email},
      workspaces: user.workspaceMembers.map((m) => ({
        slug: m.workspace.slug,
        name: m.workspace.name,
        role: m.role as WorkspaceRole,
      })),
    };
  }
}
