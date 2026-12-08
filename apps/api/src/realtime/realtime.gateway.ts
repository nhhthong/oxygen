import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type {Server, Socket} from 'socket.io';
import {AuthService} from '../auth/auth.service';
import {PrismaService} from '../prisma/prisma.service';

export type WorkspaceRealtimeEvent =
  | 'task:created'
  | 'task:updated'
  | 'task:commented'
  | 'task:deleted'
  | 'project:created'
  | 'project:updated'
  | 'project:deleted';

@WebSocketGateway({
  path: '/socket.io',
  cors: {origin: true, credentials: true},
})
export class RealtimeGateway implements OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    // Authenticate in Socket.IO middleware before 'connect' or any message is dispatched.
    server.use(async (client, next) => {
      try {
        const cookie = client.handshake.headers.cookie;
        const user = cookie ? await this.authService.getSessionUser({cookie}) : null;
        if (!user) {
          next(new Error('unauthenticated'));
          return;
        }
        client.data.userId = user.id;
        next();
      } catch {
        next(new Error('unauthenticated'));
      }
    });
  }

  @SubscribeMessage('workspace:join')
  async handleJoinWorkspace(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const userId = client.data.userId as string | undefined;
    const rawSlug =
      typeof payload === 'string'
        ? payload
        : payload !== null && typeof payload === 'object'
          ? (payload as {slug?: unknown}).slug
          : undefined;
    if (!userId || typeof rawSlug !== 'string' || !rawSlug || rawSlug.includes('\0')) {
      return {ok: false, code: 'workspace_not_found'};
    }

    const membership = await this.prisma.workspaceMember.findFirst({
      where: {userId, workspace: {slug: rawSlug}},
      select: {workspaceId: true},
    });
    if (!membership) {
      return {ok: false, code: 'workspace_not_found'};
    }

    await client.join(`workspace:${membership.workspaceId}`);
    return {ok: true};
  }

  emitWorkspaceEvent(workspaceId: string, event: WorkspaceRealtimeEvent, payload: unknown) {
    this.server?.to(`workspace:${workspaceId}`).emit(event, payload);
  }

  async evictUserFromWorkspace(workspaceId: string, userId: string) {
    if (!this.server) return;
    const room = `workspace:${workspaceId}`;
    const sockets = await this.server.in(room).fetchSockets();
    for (const s of sockets) {
      if (s.data.userId === userId) {
        s.leave(room);
      }
    }
  }
}
