import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {io, type Socket} from 'socket.io-client';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-40 realtime socket.io gateway', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
    await prisma.taskAttachment.deleteMany();
    await prisma.taskActivity.deleteMany();
    await prisma.taskComment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.taskStatus.deleteMany();
    await prisma.projectMember.deleteMany();
    await prisma.project.deleteMany();
    await prisma.workspaceMember.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    await app.listen(0);
    const addr = app.getHttpServer().address() as {port: number};
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('disconnects unauthenticated sockets, rejects non-member room join, and broadcasts task/comment events to members', async () => {
    const owner = await signup('Owner', 'rt-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'rt-outsider@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'RtWs', slug: 'rtws'})
      .expect(201);

    const homeRes = await request(app.getHttpServer())
      .get('/api/workspaces/rtws')
      .set('Cookie', owner.cookie)
      .expect(200);
    const projectId = homeRes.body.projects[0].id as string;

    // 1. Unauthenticated socket is rejected at handshake
    await new Promise<void>((resolve) => {
      const anon: Socket = io(baseUrl, {path: '/socket.io', reconnection: false});
      anon.on('connect_error', () => {
        anon.close();
        resolve();
      });
    });

    const formatCookie = (c: string | string[]) => (Array.isArray(c) ? c.join('; ') : c);

    // 2. Non-member cannot join workspace room
    const outsiderSocket = io(baseUrl, {
      path: '/socket.io',
      extraHeaders: {cookie: formatCookie(outsider.cookie)},
      reconnection: false,
    });
    await new Promise<void>((resolve) => outsiderSocket.on('connect', () => resolve()));
    const denied = await outsiderSocket.emitWithAck('workspace:join', {slug: 'rtws'});
    expect(denied).toEqual({ok: false, code: 'workspace_not_found'});
    const badSlug = await outsiderSocket.emitWithAck('workspace:join', {slug: 123});
    expect(badSlug).toEqual({ok: false, code: 'workspace_not_found'});
    outsiderSocket.close();

    // 3. Member joins room and receives task:created, task:updated, task:commented
    const memberSocket = io(baseUrl, {
      path: '/socket.io',
      extraHeaders: {cookie: formatCookie(owner.cookie)},
      reconnection: false,
    });
    await new Promise<void>((resolve) => memberSocket.on('connect', () => resolve()));
    const joined = await memberSocket.emitWithAck('workspace:join', {slug: 'rtws'});
    expect(joined).toEqual({ok: true});

    const createdPromise = new Promise<{key: string}>((resolve) => memberSocket.once('task:created', resolve));
    const updatedPromise = new Promise<{title: string}>((resolve) => memberSocket.once('task:updated', resolve));
    const commentedPromise = new Promise<{body: string}>((resolve) => memberSocket.once('task:commented', resolve));

    const taskRes = await request(app.getHttpServer())
      .post('/api/workspaces/rtws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Live task'})
      .expect(201);
    const createdEvent = await createdPromise;
    expect(createdEvent.key).toBe(taskRes.body.key);

    await request(app.getHttpServer())
      .patch(`/api/workspaces/rtws/tasks/${taskRes.body.key}`)
      .set('Cookie', owner.cookie)
      .send({title: 'Live task updated'})
      .expect(200);
    expect((await updatedPromise).title).toBe('Live task updated');

    const bulkUpdatedPromise = new Promise<{status: {id: string}}>((resolve) =>
      memberSocket.once('task:updated', resolve),
    );
    await request(app.getHttpServer())
      .patch('/api/workspaces/rtws/tasks')
      .set('Cookie', owner.cookie)
      .send({taskIds: [taskRes.body.id], statusId: 'done'})
      .expect(200);
    expect((await bulkUpdatedPromise).status.id).toBe('done');

    await request(app.getHttpServer())
      .post(`/api/workspaces/rtws/tasks/${taskRes.body.key}/comments`)
      .set('Cookie', owner.cookie)
      .send({body: 'Live comment'})
      .expect(201);
    expect((await commentedPromise).body).toBe('Live comment');

    memberSocket.close();
  });

  it('T-61 broadcasts task:deleted and project lifecycle events (including status mutations) to members and not outsiders', async () => {
    const owner = await signup('Owner2', 'rt-owner2@oxygen.dev');
    const outsider = await signup('Outsider2', 'rt-outsider2@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'RtWs2', slug: 'rtws2'})
      .expect(201);

    const formatCookie = (c: string | string[]) => (Array.isArray(c) ? c.join('; ') : c);

    const memberSocket = io(baseUrl, {
      path: '/socket.io',
      extraHeaders: {cookie: formatCookie(owner.cookie)},
      reconnection: false,
    });
    const outsiderSocket = io(baseUrl, {
      path: '/socket.io',
      extraHeaders: {cookie: formatCookie(outsider.cookie)},
      reconnection: false,
    });
    await Promise.all([
      new Promise<void>((resolve) => memberSocket.on('connect', () => resolve())),
      new Promise<void>((resolve) => outsiderSocket.on('connect', () => resolve())),
    ]);
    expect(await memberSocket.emitWithAck('workspace:join', {slug: 'rtws2'})).toEqual({ok: true});

    const outsiderEvents: string[] = [];
    for (const ev of ['task:deleted', 'project:created', 'project:updated', 'project:deleted']) {
      outsiderSocket.on(ev, () => outsiderEvents.push(ev));
    }

    const waitEvent = <T,>(event: string) =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000);
        memberSocket.once(event, (payload: T) => {
          clearTimeout(timer);
          resolve(payload);
        });
      });

    // project:created
    const projCreatedP = waitEvent<{id: string; key: string; name: string}>('project:created');
    const projRes = await request(app.getHttpServer())
      .post('/api/workspaces/rtws2/projects')
      .set('Cookie', owner.cookie)
      .send({key: 'RT', name: 'Realtime Project'})
      .expect(201);
    expect(await projCreatedP).toMatchObject({key: 'RT', name: 'Realtime Project'});

    // task:deleted
    const taskRes = await request(app.getHttpServer())
      .post('/api/workspaces/rtws2/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: projRes.body.id, title: 'To delete'})
      .expect(201);
    const taskDeletedP = waitEvent<{key: string}>('task:deleted');
    await request(app.getHttpServer())
      .delete(`/api/workspaces/rtws2/tasks/${taskRes.body.key}`)
      .set('Cookie', owner.cookie)
      .expect(204);
    expect(await taskDeletedP).toEqual({key: taskRes.body.key});

    // project:updated (metadata)
    const projUpdatedP = waitEvent<{key: string; name: string}>('project:updated');
    await request(app.getHttpServer())
      .patch('/api/workspaces/rtws2/projects/RT')
      .set('Cookie', owner.cookie)
      .send({name: 'Realtime Project v2'})
      .expect(200);
    expect(await projUpdatedP).toMatchObject({key: 'RT', name: 'Realtime Project v2'});

    // project:updated (status create, update, reorder, delete)
    const statusCreatedP = waitEvent<{key: string}>('project:updated');
    const statusRes = await request(app.getHttpServer())
      .post('/api/workspaces/rtws2/projects/RT/statuses')
      .set('Cookie', owner.cookie)
      .send({name: 'QA', category: 'started'})
      .expect(201);
    expect(await statusCreatedP).toMatchObject({key: 'RT'});

    const statusUpdatedP = waitEvent<{key: string}>('project:updated');
    await request(app.getHttpServer())
      .patch(`/api/workspaces/rtws2/projects/RT/statuses/${statusRes.body.id}`)
      .set('Cookie', owner.cookie)
      .send({name: 'QA Review'})
      .expect(200);
    expect(await statusUpdatedP).toMatchObject({key: 'RT'});

    const detailRes = await request(app.getHttpServer())
      .get('/api/workspaces/rtws2/projects/RT')
      .set('Cookie', owner.cookie)
      .expect(200);
    const reversed = (detailRes.body.statuses as {id: string}[]).map((s) => s.id).reverse();
    const statusReorderedP = waitEvent<{key: string}>('project:updated');
    await request(app.getHttpServer())
      .put('/api/workspaces/rtws2/projects/RT/statuses/reorder')
      .set('Cookie', owner.cookie)
      .send({statusIds: reversed})
      .expect(200);
    expect(await statusReorderedP).toMatchObject({key: 'RT'});

    const statusDeletedP = waitEvent<{key: string}>('project:updated');
    await request(app.getHttpServer())
      .delete(`/api/workspaces/rtws2/projects/RT/statuses/${statusRes.body.id}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(await statusDeletedP).toMatchObject({key: 'RT'});

    // project:deleted
    const projDeletedP = waitEvent<{key: string}>('project:deleted');
    await request(app.getHttpServer())
      .delete('/api/workspaces/rtws2/projects/RT')
      .set('Cookie', owner.cookie)
      .expect(204);
    expect(await projDeletedP).toEqual({key: 'RT'});

    // Outsider received nothing
    await new Promise((r) => setTimeout(r, 100));
    expect(outsiderEvents).toEqual([]);

    memberSocket.close();
    outsiderSocket.close();
  });

  it('T-73 scopes private-project realtime events to Owner and ProjectMembers without leaking to non-member Admin/Member (D-13)', async () => {
    const owner = await signup('RtPrivOwner', 'rt-priv-owner@oxygen.dev');
    const invited = await signup('RtPrivInvited', 'rt-priv-invited@oxygen.dev');
    const admin = await signup('RtPrivAdmin', 'rt-priv-admin@oxygen.dev');
    const member = await signup('RtPrivMember', 'rt-priv-member@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'RtPrivWs', slug: 'rtprivws'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: invited.id, role: 'member'},
        {workspaceId, userId: admin.id, role: 'admin'},
        {workspaceId, userId: member.id, role: 'member'},
      ],
    });

    const formatCookie = (c: string | string[]) => (Array.isArray(c) ? c.join('; ') : c);
    const connectAndJoin = async (cookie: string | string[]) => {
      const sock = io(baseUrl, {
        path: '/socket.io',
        extraHeaders: {cookie: formatCookie(cookie)},
        reconnection: false,
      });
      await new Promise<void>((resolve) => sock.on('connect', () => resolve()));
      expect(await sock.emitWithAck('workspace:join', {slug: 'rtprivws'})).toEqual({ok: true});
      return sock;
    };

    const [ownerSock, invitedSock, adminSock, memberSock] = await Promise.all([
      connectAndJoin(owner.cookie),
      connectAndJoin(invited.cookie),
      connectAndJoin(admin.cookie),
      connectAndJoin(member.cookie),
    ]);

    const leakedAdmin: string[] = [];
    const leakedMember: string[] = [];
    const allEvents = [
      'project:created',
      'project:updated',
      'project:deleted',
      'task:created',
      'task:updated',
      'task:commented',
      'task:deleted',
    ] as const;
    for (const ev of allEvents) {
      adminSock.on(ev, () => leakedAdmin.push(ev));
      memberSock.on(ev, () => leakedMember.push(ev));
    }

    const waitEvent = <T,>(sock: Socket, event: string) =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000);
        sock.once(event, (payload: T) => {
          clearTimeout(timer);
          resolve(payload);
        });
      });

    try {
      // Create private project: Owner receives project:created; non-members do not
      const ownerCreatedP = waitEvent<{key: string}>(ownerSock, 'project:created');
      const privProj = await request(app.getHttpServer())
        .post('/api/workspaces/rtprivws/projects')
        .set('Cookie', owner.cookie)
        .send({key: 'SEC', name: 'Secret RT', visibility: 'private'})
        .expect(201);
      expect((await ownerCreatedP).key).toBe('SEC');

      // Add `invited` as ProjectMember -> both Owner and `invited` receive project:updated
      const ownerMemberP = waitEvent<{key: string}>(ownerSock, 'project:updated');
      const invitedMemberP = waitEvent<{key: string}>(invitedSock, 'project:updated');
      await request(app.getHttpServer())
        .post('/api/workspaces/rtprivws/projects/SEC/members')
        .set('Cookie', owner.cookie)
        .send({userId: invited.id})
        .expect(201);
      expect((await ownerMemberP).key).toBe('SEC');
      expect((await invitedMemberP).key).toBe('SEC');

      // task:created, task:updated, task:commented, task:deleted -> Owner + invited receive; admin + member do NOT
      const ownerTaskCreatedP = waitEvent<{key: string}>(ownerSock, 'task:created');
      const invitedTaskCreatedP = waitEvent<{key: string}>(invitedSock, 'task:created');
      const taskRes = await request(app.getHttpServer())
        .post('/api/workspaces/rtprivws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId: privProj.body.id, title: 'Private task'})
        .expect(201);
      expect((await ownerTaskCreatedP).key).toBe(taskRes.body.key);
      expect((await invitedTaskCreatedP).key).toBe(taskRes.body.key);

      const ownerTaskUpdatedP = waitEvent<{title: string}>(ownerSock, 'task:updated');
      const invitedTaskUpdatedP = waitEvent<{title: string}>(invitedSock, 'task:updated');
      await request(app.getHttpServer())
        .patch(`/api/workspaces/rtprivws/tasks/${taskRes.body.key}`)
        .set('Cookie', invited.cookie)
        .send({title: 'Private task v2'})
        .expect(200);
      expect((await ownerTaskUpdatedP).title).toBe('Private task v2');
      expect((await invitedTaskUpdatedP).title).toBe('Private task v2');

      const ownerCommentP = waitEvent<{body: string}>(ownerSock, 'task:commented');
      const invitedCommentP = waitEvent<{body: string}>(invitedSock, 'task:commented');
      await request(app.getHttpServer())
        .post(`/api/workspaces/rtprivws/tasks/${taskRes.body.key}/comments`)
        .set('Cookie', invited.cookie)
        .send({body: 'Secret note'})
        .expect(201);
      expect((await ownerCommentP).body).toBe('Secret note');
      expect((await invitedCommentP).body).toBe('Secret note');

      const ownerTaskDeletedP = waitEvent<{key: string}>(ownerSock, 'task:deleted');
      const invitedTaskDeletedP = waitEvent<{key: string}>(invitedSock, 'task:deleted');
      await request(app.getHttpServer())
        .delete(`/api/workspaces/rtprivws/tasks/${taskRes.body.key}`)
        .set('Cookie', owner.cookie)
        .expect(204);
      expect((await ownerTaskDeletedP).key).toBe(taskRes.body.key);
      expect((await invitedTaskDeletedP).key).toBe(taskRes.body.key);

      // project:deleted -> Owner + invited receive (captured before delete); admin + member do NOT
      const ownerProjDeletedP = waitEvent<{key: string}>(ownerSock, 'project:deleted');
      const invitedProjDeletedP = waitEvent<{key: string}>(invitedSock, 'project:deleted');
      await request(app.getHttpServer())
        .delete('/api/workspaces/rtprivws/projects/SEC')
        .set('Cookie', owner.cookie)
        .expect(204);
      expect((await ownerProjDeletedP).key).toBe('SEC');
      expect((await invitedProjDeletedP).key).toBe('SEC');

      await new Promise((r) => setTimeout(r, 150));
      expect(leakedAdmin).toEqual([]);
      expect(leakedMember).toEqual([]);

      // Sanity check: workspace-visibility project events still reach admin and member
      const adminPubP = waitEvent<{key: string}>(adminSock, 'project:created');
      const memberPubP = waitEvent<{key: string}>(memberSock, 'project:created');
      await request(app.getHttpServer())
        .post('/api/workspaces/rtprivws/projects')
        .set('Cookie', owner.cookie)
        .send({key: 'PUB', name: 'Public RT', visibility: 'workspace'})
        .expect(201);
      expect((await adminPubP).key).toBe('PUB');
      expect((await memberPubP).key).toBe('PUB');
    } finally {
      ownerSock.close();
      invitedSock.close();
      adminSock.close();
      memberSock.close();
    }
  });
});
