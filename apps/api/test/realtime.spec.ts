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
});
