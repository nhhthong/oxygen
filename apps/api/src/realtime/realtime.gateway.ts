import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type {ProjectVisibility} from '@oxygen-pm/shared';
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
  | 'project:deleted'
  | 'notification:created';

@WebSocketGateway({
  path: '/socket.io',
  cors: {origin: true, credentials: true},
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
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

  async handleConnection(client: Socket) {
    const userId = client.data.userId as string | undefined;
    if (userId) {
      await client.join(`user:${userId}`);
    }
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
    await client.join(`workspace:${membership.workspaceId}:user:${userId}`);
    return {ok: true};
  }

  emitWorkspaceEvent(workspaceId: string, event: WorkspaceRealtimeEvent, payload: unknown) {
    this.server?.to(`workspace:${workspaceId}`).emit(event, payload);
  }

  emitToUsers(userIds: Iterable<string>, event: WorkspaceRealtimeEvent, payload: unknown, workspaceId?: string) {
    if (!this.server) return;
    const rooms = [...new Set(userIds)].map((uid) =>
      workspaceId ? `workspace:${workspaceId}:user:${uid}` : `user:${uid}`,
    );
    if (rooms.length === 0) return;
    this.server.to(rooms).emit(event, payload);
  }

  /**
   * Emits a project-scoped realtime event enforcing D-13 visibility rules.
   * `workspace` projects broadcast to `workspace:<workspaceId>`; `private` projects emit only to
   * Workspace Owners and `ProjectMember`s joined to that workspace.
   */
  async emitProjectScopedEvent(
    workspaceId: string,
    projectId: string,
    visibility: ProjectVisibility,
    event: WorkspaceRealtimeEvent,
    payload: unknown,
    recipientUserIds?: string[],
  ) {
    if (!this.server) return;
    if (visibility === 'workspace') {
      this.emitWorkspaceEvent(workspaceId, event, payload);
      return;
    }
    const [owners, projectMembers] = await Promise.all([
      this.prisma.workspaceMember.findMany({
        where: {workspaceId, role: 'owner'},
        select: {userId: true},
      }),
      recipientUserIds !== undefined
        ? Promise.resolve(recipientUserIds.map((userId) => ({userId})))
        : this.prisma.projectMember.findMany({
            where: {projectId},
            select: {userId: true},
          }),
    ]);
    const authorized = new Set<string>([
      ...owners.map((o) => o.userId),
      ...projectMembers.map((m) => m.userId),
    ]);
    this.emitToUsers(authorized, event, payload, workspaceId);
  }

  async evictUserFromWorkspace(workspaceId: string, userId: string) {
    if (!this.server) return;
    const room = `workspace:${workspaceId}`;
    const userRoom = `workspace:${workspaceId}:user:${userId}`;
    const sockets = await this.server.in(room).fetchSockets();
    for (const s of sockets) {
      if (s.data.userId === userId) {
        s.leave(room);
        s.leave(userRoom);
      }
    }
  }
}
