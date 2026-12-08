import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {Notification, NotificationList, ReadAllNotificationsResponse} from '@oxygen-pm/shared';
import {io, type Socket} from 'socket.io-client';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';
import {TasksService} from '../src/tasks/tasks.service';

describe('T-74 notifications inbox, @mentions, fan-out, D-13 private projects, and realtime', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tasksService: TasksService;
  let baseUrl: string;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
    await prisma.notification.deleteMany();
    await prisma.taskDependency.deleteMany();
    await prisma.taskWatcher.deleteMany();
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

  async function setupWorkspace() {
    const owner = await signup('Ada Lovelace', 'ada@oxygen.dev');
    const member = await signup('Grace Hopper', 'grace.hopper@oxygen.dev');
    const watcher = await signup('Alan Turing', 'alan@oxygen.dev');
    const outsider = await signup('Outsider', 'outsider@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'NotifWs', slug: 'notifws'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: member.id, role: 'member'},
        {workspaceId, userId: watcher.id, role: 'member'},
      ],
    });

    const projRes = await request(app.getHttpServer())
      .post('/api/workspaces/notifws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Public', key: 'PUB'})
      .expect(201);

    return {owner, member, watcher, outsider, workspaceId, projectId: projRes.body.id as string};
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    tasksService = app.get(TasksService);
    await app.listen(0);
    const addr = app.getHttpServer().address() as {port: number};
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('fans out on assignment, skips self-assignment, notifies watchers on update, and supports mark-read / read-all / 404 isolation', async () => {
    const {owner, member, watcher, outsider, projectId} = await setupWorkspace();

    // 1. Self-assignment does NOT notify actor
    await request(app.getHttpServer())
      .post('/api/workspaces/notifws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Self task', assigneeId: owner.id})
      .expect(201);

    const ownerInbox0 = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications')
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(ownerInbox0.notifications).toHaveLength(0);
    expect(ownerInbox0.unreadCount).toBe(0);

    // 2. Assigning another member on createTask notifies them
    const taskRes = await request(app.getHttpServer())
      .post('/api/workspaces/notifws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Ship inbox', assigneeId: member.id})
      .expect(201);
    const taskKey = taskRes.body.key as string;
    const taskId = taskRes.body.id as string;

    // Add watcher explicitly
    await request(app.getHttpServer())
      .post(`/api/workspaces/notifws/tasks/${taskKey}/watch`)
      .set('Cookie', watcher.cookie)
      .expect(200);

    // 3. Updating status notifies watchers (member + watcher), NOT actor (owner)
    await request(app.getHttpServer())
      .patch(`/api/workspaces/notifws/tasks/${taskKey}`)
      .set('Cookie', owner.cookie)
      .send({statusId: 'in_progress'})
      .expect(200);

    // 4. Bulk update reassigning to watcher notifies watcher as 'assigned'
    await request(app.getHttpServer())
      .patch('/api/workspaces/notifws/tasks')
      .set('Cookie', owner.cookie)
      .send({taskIds: [taskId], assigneeId: watcher.id})
      .expect(200);

    const memberInbox = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications')
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(memberInbox.unreadCount).toBe(2);
    expect(memberInbox.notifications.map((n) => n.type)).toEqual(['task_updated', 'assigned']);
    expect(memberInbox.notifications[0]?.actorName).toBe('Ada Lovelace');
    expect(memberInbox.notifications[0]?.taskKey).toBe(taskKey);

    const watcherInbox = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications')
          .set('Cookie', watcher.cookie)
          .expect(200)
      ).body,
    );
    expect(watcherInbox.unreadCount).toBe(2);
    expect(watcherInbox.notifications.map((n) => n.type)).toEqual(['assigned', 'task_updated']);

    // 5. Query params: limit=1 and unreadOnly=true
    const limited = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications?limit=1&unreadOnly=true')
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(limited.notifications).toHaveLength(1);
    expect(limited.unreadCount).toBe(2);

    // 6. Own-user isolation & NUL-byte ID -> 404 notification_not_found; outsider -> 404 workspace_not_found
    const memberNotifId = memberInbox.notifications[0]!.id;
    await request(app.getHttpServer())
      .patch(`/api/workspaces/notifws/notifications/${memberNotifId}/read`)
      .set('Cookie', watcher.cookie)
      .expect(404)
      .expect(({body}) => expect(body.code).toBe('notification_not_found'));

    await request(app.getHttpServer())
      .patch(`/api/workspaces/notifws/notifications/${encodeURIComponent('bad\0id')}/read`)
      .set('Cookie', member.cookie)
      .expect(404)
      .expect(({body}) => expect(body.code).toBe('notification_not_found'));

    await request(app.getHttpServer())
      .get('/api/workspaces/notifws/notifications')
      .set('Cookie', outsider.cookie)
      .expect(404)
      .expect(({body}) => expect(body.code).toBe('workspace_not_found'));

    // 7. Mark single notification read
    const marked = Notification.parse(
      (
        await request(app.getHttpServer())
          .patch(`/api/workspaces/notifws/notifications/${memberNotifId}/read`)
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(marked.readAt).not.toBeNull();

    const unreadOnlyAfter = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications?unreadOnly=true')
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(unreadOnlyAfter.notifications).toHaveLength(1);
    expect(unreadOnlyAfter.unreadCount).toBe(1);

    // 8. Mark all read
    const readAll = ReadAllNotificationsResponse.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/notifws/notifications/read-all')
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(readAll).toEqual({unreadCount: 0});

    const memberFinal = NotificationList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/notifws/notifications')
          .set('Cookie', member.cookie)
          .expect(200)
      ).body,
    );
    expect(memberFinal.unreadCount).toBe(0);
    expect(memberFinal.notifications.every((n) => n.readAt !== null)).toBe(true);
  });

  it('parses @mentions in comments with deduplication, handles viaAgent actions, and enforces D-13 private-project isolation', async () => {
    const {owner, member, watcher, workspaceId, projectId} = await setupWorkspace();

    // Create task watched by owner (creator) and member (assignee)
    const taskRes = await request(app.getHttpServer())
      .post('/api/workspaces/notifws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Mention test', assigneeId: member.id})
      .expect(201);
    const taskKey = taskRes.body.key as string;

    // Clear initial assignment notification for clean assertions
    await prisma.notification.deleteMany();

    // Owner comments mentioning @grace.hopper (also a watcher) and @Alan.Turing (not a watcher yet) and @ada (self)
    await request(app.getHttpServer())
      .post(`/api/workspaces/notifws/tasks/${taskKey}/comments`)
      .set('Cookie', owner.cookie)
      .send({body: 'Hey @Grace.Hopper and @Alan.Turing, cc @ada (ignore plain foo@bar.com).'})
      .expect(201);

    // Owner (actor) gets nothing
    const ownerNotifs = await prisma.notification.findMany({where: {workspaceId, userId: owner.id}});
    expect(ownerNotifs).toHaveLength(0);

    // Member is both watcher & mentioned -> single 'mentioned' notification (deduplicated)
    const memberNotifs = await prisma.notification.findMany({where: {workspaceId, userId: member.id}});
    expect(memberNotifs).toHaveLength(1);
    expect(memberNotifs[0]!.type).toBe('mentioned');
    expect(memberNotifs[0]!.viaAgent).toBe(false);

    // Watcher (Alan) matched by normalized name -> 'mentioned'
    const watcherNotifs = await prisma.notification.findMany({where: {workspaceId, userId: watcher.id}});
    expect(watcherNotifs).toHaveLength(1);
    expect(watcherNotifs[0]!.type).toBe('mentioned');

    // Member replies without mentions -> owner (watcher) gets 'commented', member gets nothing
    await prisma.notification.deleteMany();
    await request(app.getHttpServer())
      .post(`/api/workspaces/notifws/tasks/${taskKey}/comments`)
      .set('Cookie', member.cookie)
      .send({body: 'Looks good to me!'})
      .expect(201);

    const ownerAfterReply = await prisma.notification.findMany({where: {workspaceId, userId: owner.id}});
    expect(ownerAfterReply).toHaveLength(1);
    expect(ownerAfterReply[0]!.type).toBe('commented');

    // Agent action (viaAgent = true) produces type 'agent_action' with viaAgent: true
    await prisma.notification.deleteMany();
    await tasksService.updateTask(workspaceId, taskKey, owner.id, 'owner', {priority: 'high'}, true);
    const memberAgentNotifs = await prisma.notification.findMany({where: {workspaceId, userId: member.id}});
    expect(memberAgentNotifs).toHaveLength(1);
    expect(memberAgentNotifs[0]!.type).toBe('agent_action');
    expect(memberAgentNotifs[0]!.viaAgent).toBe(true);

    // D-13 Private project suppression: member is in private project, watcher (Alan) is NOT
    await prisma.notification.deleteMany();
    const privProjRes = await request(app.getHttpServer())
      .post('/api/workspaces/notifws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Secret', key: 'SEC', visibility: 'private'})
      .expect(201);
    const privProjId = privProjRes.body.id as string;

    await prisma.projectMember.create({data: {projectId: privProjId, userId: member.id}});

    const privTaskRes = await request(app.getHttpServer())
      .post('/api/workspaces/notifws/tasks')
      .set('Cookie', member.cookie)
      .send({projectId: privProjId, title: 'Classified'})
      .expect(201);
    const privTaskKey = privTaskRes.body.key as string;

    // Member mentions @ada (Workspace Owner -> allowed) and @alan (non-member -> MUST BE SUPPRESSED)
    await request(app.getHttpServer())
      .post(`/api/workspaces/notifws/tasks/${privTaskKey}/comments`)
      .set('Cookie', member.cookie)
      .send({body: 'Paging @ada and @alan about secret project.'})
      .expect(201);

    const ownerPrivNotifs = await prisma.notification.findMany({where: {workspaceId, userId: owner.id}});
    expect(ownerPrivNotifs).toHaveLength(1);
    expect(ownerPrivNotifs[0]!.type).toBe('mentioned');
    expect(ownerPrivNotifs[0]!.taskKey).toBe(privTaskKey);

    const alanPrivNotifs = await prisma.notification.findMany({where: {workspaceId, userId: watcher.id}});
    expect(alanPrivNotifs).toHaveLength(0);
  });

  it('emits realtime notification:created only to the recipient in workspace:<id>:user:<id>', async () => {
    const {owner, member, watcher, projectId} = await setupWorkspace();
    const formatCookie = (c: string | string[]) => (Array.isArray(c) ? c.join('; ') : c);

    const connectAndJoin = async (cookie: string | string[]) => {
      const s: Socket = io(baseUrl, {
        path: '/socket.io',
        extraHeaders: {cookie: formatCookie(cookie)},
        reconnection: false,
      });
      await new Promise<void>((resolve) => s.on('connect', () => resolve()));
      const ack = await s.emitWithAck('workspace:join', {slug: 'notifws'});
      expect(ack).toEqual({ok: true});
      return s;
    };

    const memberSocket = await connectAndJoin(member.cookie);
    const watcherSocket = await connectAndJoin(watcher.cookie);

    try {
      const receivedByMember = new Promise<Notification>((resolve) =>
        memberSocket.once('notification:created', (payload) => resolve(Notification.parse(payload))),
      );
      let watcherGotEvent = false;
      watcherSocket.on('notification:created', () => {
        watcherGotEvent = true;
      });

      const taskRes = await request(app.getHttpServer())
        .post('/api/workspaces/notifws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId, title: 'Realtime notif task', assigneeId: member.id})
        .expect(201);

      const notif = await receivedByMember;
      expect(notif.userId).toBe(member.id);
      expect(notif.type).toBe('assigned');
      expect(notif.taskKey).toBe(taskRes.body.key);
      expect(notif.actorId).toBe(owner.id);
      expect(notif.actorName).toBe('Ada Lovelace');

      // Give any stray event a tick to arrive
      await new Promise((r) => setTimeout(r, 50));
      expect(watcherGotEvent).toBe(false);
    } finally {
      memberSocket.close();
      watcherSocket.close();
    }
  });
});
