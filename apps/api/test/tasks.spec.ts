import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {Task, TaskComment, TaskDependencies, TaskDetail, TaskList, TaskWatchersResponse} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {StorageService} from '../src/files/storage';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-37 tasks CRUD, atomic keys, bulk update, comments, and activity', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: StorageService;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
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

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    await app.init();
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('creates sequential keys atomically, filters/sorts, bulk updates, comments, and enforces 404', async () => {
    const owner = await signup('Owner', 'task-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'task-outsider@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'TaskWs', slug: 'taskws'})
      .expect(201);

    const projRes = await request(app.getHttpServer())
      .post('/api/workspaces/taskws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Oxygen', key: 'OXY'})
      .expect(201);
    const projectId = projRes.body.id as string;

    // Concurrent creates get distinct sequential OXY-1, OXY-2, OXY-3
    const [c1, c2, c3] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/workspaces/taskws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId, title: 'Task A', priority: 'high', assigneeId: owner.id}),
      request(app.getHttpServer())
        .post('/api/workspaces/taskws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId, title: 'Task B', priority: 'low'}),
      request(app.getHttpServer())
        .post('/api/workspaces/taskws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId, title: 'Task C'}),
    ]);
    expect([c1.status, c2.status, c3.status]).toEqual([201, 201, 201]);
    const createdTasks = [c1.body, c2.body, c3.body].map((b) => Task.parse(b));
    expect(createdTasks.map((t) => t.key).sort()).toEqual(['OXY-1', 'OXY-2', 'OXY-3']);

    // Invalid assignee rejected with 400
    await request(app.getHttpServer())
      .post('/api/workspaces/taskws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Bad assignee', assigneeId: outsider.id})
      .expect(400)
      .expect({code: 'invalid_assignee'});

    // Bulk update status to done for first two tasks
    const bulkIds = [createdTasks[0]!.id, createdTasks[1]!.id];
    const bulkRes = await request(app.getHttpServer())
      .patch('/api/workspaces/taskws/tasks')
      .set('Cookie', owner.cookie)
      .send({taskIds: bulkIds, statusId: 'done'})
      .expect(200);
    expect(TaskList.parse(bulkRes.body).tasks.every((t) => t.status.id === 'done')).toBe(true);

    // Filter open tasks -> only 1 left
    const openRes = await request(app.getHttpServer())
      .get('/api/workspaces/taskws/tasks?status=open&project=OXY')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(TaskList.parse(openRes.body).tasks).toHaveLength(1);

    // Single task update + comment + detail
    const targetKey = createdTasks[0]!.key;
    const updRes = await request(app.getHttpServer())
      .patch(`/api/workspaces/taskws/tasks/${targetKey}`)
      .set('Cookie', owner.cookie)
      .send({description: 'Updated markdown', dueDate: '2026-12-31'})
      .expect(200);
    expect(Task.parse(updRes.body).dueDate).toBe('2026-12-31');

    const commentRes = await request(app.getHttpServer())
      .post(`/api/workspaces/taskws/tasks/${targetKey}/comments`)
      .set('Cookie', owner.cookie)
      .send({body: 'Looks good'})
      .expect(201);
    expect(TaskComment.parse(commentRes.body).body).toBe('Looks good');

    const detailRes = await request(app.getHttpServer())
      .get(`/api/workspaces/taskws/tasks/${targetKey}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    const detail = TaskDetail.parse(detailRes.body);
    expect(detail.comments).toHaveLength(1);
    expect(detail.activity.map((a) => a.type)).toEqual(['created', 'status_changed', 'commented']);

    // Empty string assigneeId rejected
    await request(app.getHttpServer())
      .post('/api/workspaces/taskws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Empty assignee', assigneeId: ''})
      .expect(400)
      .expect({code: 'invalid_assignee'});

    // Priority & search filters + project progress
    const highRes = await request(app.getHttpServer())
      .get('/api/workspaces/taskws/tasks?priority=high&search=Task%20A')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(TaskList.parse(highRes.body).tasks.map((t) => t.title)).toEqual(['Task A']);

    const projDetail = await request(app.getHttpServer())
      .get('/api/workspaces/taskws/projects/OXY')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(projDetail.body.project.progress).toBe(67);
    expect(projDetail.body.project.openTasks).toBe(1);

    // Concurrent bulkUpdate + updateTask to same status emits only 1 status_changed activity
    const openKey = openRes.body.tasks[0].key as string;
    const openId = openRes.body.tasks[0].id as string;
    await Promise.all([
      request(app.getHttpServer())
        .patch('/api/workspaces/taskws/tasks')
        .set('Cookie', owner.cookie)
        .send({taskIds: [openId], statusId: 'in_progress'}),
      request(app.getHttpServer())
        .patch(`/api/workspaces/taskws/tasks/${openKey}`)
        .set('Cookie', owner.cookie)
        .send({statusId: 'in_progress'}),
    ]);
    const concDetail = await request(app.getHttpServer())
      .get(`/api/workspaces/taskws/tasks/${openKey}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(TaskDetail.parse(concDetail.body).activity.filter((a) => a.type === 'status_changed')).toHaveLength(1);

    // Non-member -> 404
    await request(app.getHttpServer()).get('/api/workspaces/taskws/tasks').set('Cookie', outsider.cookie).expect(404);
    await request(app.getHttpServer())
      .get(`/api/workspaces/taskws/tasks/${targetKey}`)
      .set('Cookie', outsider.cookie)
      .expect(404);
  });

  it('T-54 enforces D-11 delete permissions, cascades rows, removes stored files, and never reuses keys', async () => {
    const owner = await signup('Owner', 'del-owner@oxygen.dev');
    const admin = await signup('Admin', 'del-admin@oxygen.dev');
    const memberA = await signup('Member A', 'del-member-a@oxygen.dev');
    const memberB = await signup('Member B', 'del-member-b@oxygen.dev');
    const guest = await signup('Guest', 'del-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'del-outsider@oxygen.dev');

    const server = app.getHttpServer();
    const wsRes = await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'DelWs', slug: 'delws'}).expect(201);
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: wsRes.body.id, userId: admin.id, role: 'admin'},
        {workspaceId: wsRes.body.id, userId: memberA.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: memberB.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: guest.id, role: 'guest'},
      ],
    });
    const projRes = await request(server).post('/api/workspaces/delws/projects').set('Cookie', owner.cookie).send({name: 'Del', key: 'DEL'}).expect(201);
    const projectId = projRes.body.id as string;

    const createAs = (cookie: string, title: string) =>
      request(server).post('/api/workspaces/delws/tasks').set('Cookie', cookie).send({projectId, title}).expect(201);

    const ownerTask = (await createAs(owner.cookie, 'Owner task')).body as Task; // DEL-1
    const memberATask = (await createAs(memberA.cookie, 'Member A task')).body as Task; // DEL-2
    const adminTarget = (await createAs(memberB.cookie, 'Admin target')).body as Task; // DEL-3
    const highestTask = (await createAs(owner.cookie, 'Highest task')).body as Task; // DEL-4

    // Comment + attachment on memberATask (DEL-2)
    await request(server).post(`/api/workspaces/delws/tasks/${memberATask.key}/comments`).set('Cookie', memberA.cookie).send({body: 'to delete'}).expect(201);
    const presign = await request(server)
      .post(`/api/workspaces/delws/tasks/${memberATask.key}/attachments/presign`)
      .set('Cookie', memberA.cookie)
      .send({filename: 'note.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(200);
    await request(server).put(presign.body.uploadUrl).set('content-type', 'text/plain').send('hello').expect(200);
    await request(server)
      .post(`/api/workspaces/delws/tasks/${memberATask.key}/attachments`)
      .set('Cookie', memberA.cookie)
      .send({objectKey: presign.body.objectKey, filename: 'note.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(201);
    expect(await storage.size(presign.body.objectKey)).toBe(5);

    // Non-member -> 404; Guest -> 403 on all writes (and 200 on reads); another Member -> 403 on delete
    await request(server).delete(`/api/workspaces/delws/tasks/${ownerTask.key}`).set('Cookie', outsider.cookie).expect(404);
    await request(server).delete(`/api/workspaces/delws/tasks/${ownerTask.key}`).set('Cookie', guest.cookie).expect(403);
    await request(server).post('/api/workspaces/delws/tasks').set('Cookie', guest.cookie).send({projectId, title: 'No'}).expect(403).expect({code: 'forbidden'});
    await request(server).patch(`/api/workspaces/delws/tasks/${ownerTask.key}`).set('Cookie', guest.cookie).send({title: 'No'}).expect(403).expect({code: 'forbidden'});
    await request(server).patch('/api/workspaces/delws/tasks').set('Cookie', guest.cookie).send({taskIds: [ownerTask.id], statusId: 'done'}).expect(403).expect({code: 'forbidden'});
    await request(server).post(`/api/workspaces/delws/tasks/${ownerTask.key}/comments`).set('Cookie', guest.cookie).send({body: 'No'}).expect(403).expect({code: 'forbidden'});
    await request(server).get('/api/workspaces/delws/tasks').set('Cookie', guest.cookie).expect(200);
    await request(server).get(`/api/workspaces/delws/tasks/${ownerTask.key}`).set('Cookie', guest.cookie).expect(200);
    await request(server).delete(`/api/workspaces/delws/tasks/${memberATask.key}`).set('Cookie', memberB.cookie).expect(403);
    await request(server).delete(`/api/workspaces/delws/tasks/${ownerTask.key}`).set('Cookie', memberA.cookie).expect(403);

    // Member deletes own task (DEL-2) -> 204 + DB cascade + stored file removed
    await request(server).delete(`/api/workspaces/delws/tasks/${memberATask.key}`).set('Cookie', memberA.cookie).expect(204);
    expect(await prisma.task.findUnique({where: {id: memberATask.id}})).toBeNull();
    expect(await prisma.taskComment.count({where: {taskId: memberATask.id}})).toBe(0);
    expect(await prisma.taskActivity.count({where: {taskId: memberATask.id}})).toBe(0);
    expect(await prisma.taskAttachment.count({where: {taskId: memberATask.id}})).toBe(0);
    expect(await storage.size(presign.body.objectKey)).toBeNull();

    // Admin deletes Member B's task (DEL-3) even when storage.delete throws -> 204
    await prisma.taskAttachment.create({
      data: {taskId: adminTarget.id, objectKey: 'fail/key.txt', filename: 'f.txt', contentType: 'text/plain', sizeBytes: 1, uploaderId: admin.id},
    });
    const spy = vi.spyOn(storage, 'delete').mockRejectedValueOnce(new Error('disk offline'));
    await request(server).delete(`/api/workspaces/delws/tasks/${adminTarget.key}`).set('Cookie', admin.cookie).expect(204);
    expect(spy).toHaveBeenCalledWith('fail/key.txt');
    expect(await prisma.task.findUnique({where: {id: adminTarget.id}})).toBeNull();
    spy.mockRestore();

    // Owner deletes highest task (DEL-4), then next created task gets DEL-5 (never reused)
    await request(server).delete(`/api/workspaces/delws/tasks/${highestTask.key}`).set('Cookie', owner.cookie).expect(204);
    const nextTask = (await createAs(owner.cookie, 'After delete')).body as Task;
    expect(nextTask.key).toBe('DEL-5');

    // Deleting already-deleted task -> 404
    await request(server).delete(`/api/workspaces/delws/tasks/${highestTask.key}`).set('Cookie', owner.cookie).expect(404);
  });

  it('T-62 applies FK/pagination indexes and paginates tasks deterministically across default and due sorts', async () => {
    // 1. Verify PostgreSQL indexes from Prisma schema exist
    const indexes = await prisma.$queryRaw<{tablename: string; indexdef: string}[]>`
      SELECT tablename, indexdef FROM pg_indexes WHERE schemaname = 'public'
    `;
    const hasIdx = (table: string, cols: string) =>
      indexes.some((r) => r.tablename === table && r.indexdef.includes(`(${cols})`));
    expect(hasIdx('Task', '"projectId", "createdAt", id')).toBe(true);
    expect(hasIdx('Task', '"statusId"')).toBe(true);
    expect(hasIdx('Task', '"assigneeId"')).toBe(true);
    expect(hasIdx('TaskComment', '"taskId"')).toBe(true);
    expect(hasIdx('TaskActivity', '"taskId"')).toBe(true);
    expect(hasIdx('TaskAttachment', '"taskId"')).toBe(true);
    expect(hasIdx('WorkspaceMember', '"userId"')).toBe(true);
    expect(hasIdx('ProjectMember', '"userId"')).toBe(true);
    expect(hasIdx('ApiToken', '"userId"')).toBe(true);

    const owner = await signup('Owner', 'page-owner@oxygen.dev');
    const server = app.getHttpServer();
    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'PageWs', slug: 'pagews'}).expect(201);
    const projRes = await request(server)
      .post('/api/workspaces/pagews/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Paginate', key: 'PAG'})
      .expect(201);
    const projectId = projRes.body.id as string;
    const todoStatus = await prisma.taskStatus.findFirstOrThrow({where: {projectId, slug: 'todo'}});

    // Seed 5 tasks with deterministic tied timestamps, tied due dates, and multiple null due dates
    const t0 = new Date('2026-06-01T10:00:00.000Z');
    const t1 = new Date('2026-06-02T10:00:00.000Z');
    await prisma.task.createMany({
      data: [
        {id: 't_a', projectId, key: 'PAG-1', title: 'Alpha', statusId: todoStatus.id, creatorId: owner.id, createdAt: t0, dueDate: '2026-07-02'},
        {id: 't_b', projectId, key: 'PAG-2', title: 'Beta', statusId: todoStatus.id, creatorId: owner.id, createdAt: t1, dueDate: '2026-07-01'},
        {id: 't_c', projectId, key: 'PAG-3', title: 'Gamma', statusId: todoStatus.id, creatorId: owner.id, createdAt: t1, dueDate: '2026-07-01'},
        {id: 't_d', projectId, key: 'PAG-4', title: 'Delta', statusId: todoStatus.id, creatorId: owner.id, createdAt: t0, dueDate: null},
        {id: 't_e', projectId, key: 'PAG-5', title: 'Epsilon', statusId: todoStatus.id, creatorId: owner.id, createdAt: t0, dueDate: null},
      ],
    });

    // Backward-compatible unpaginated request returns all 5 tasks
    const allRes = await request(server).get('/api/workspaces/pagews/tasks?project=PAG').set('Cookie', owner.cookie).expect(200);
    const allParsed = TaskList.parse(allRes.body);
    expect(allParsed.tasks.map((t) => t.id)).toEqual(['t_c', 't_b', 't_e', 't_d', 't_a']);

    // Default sort (createdAt desc, id desc) with limit=2 -> 3 non-overlapping pages
    const p1 = TaskList.parse(
      (await request(server).get('/api/workspaces/pagews/tasks?project=PAG&limit=2').set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(p1.tasks.map((t) => t.id)).toEqual(['t_c', 't_b']);
    expect(typeof p1.nextCursor).toBe('string');

    const p2 = TaskList.parse(
      (
        await request(server)
          .get(`/api/workspaces/pagews/tasks?project=PAG&limit=2&cursor=${encodeURIComponent(p1.nextCursor!)}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(p2.tasks.map((t) => t.id)).toEqual(['t_e', 't_d']);
    expect(typeof p2.nextCursor).toBe('string');

    const p3 = TaskList.parse(
      (
        await request(server)
          .get(`/api/workspaces/pagews/tasks?project=PAG&limit=2&cursor=${encodeURIComponent(p2.nextCursor!)}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(p3.tasks.map((t) => t.id)).toEqual(['t_a']);
    expect(p3.nextCursor).toBeNull();

    // Due sort (dueDate asc nulls last, id asc) with limit=2 + status=open filter
    const d1 = TaskList.parse(
      (await request(server).get('/api/workspaces/pagews/tasks?project=PAG&status=open&sort=due&limit=2').set('Cookie', owner.cookie).expect(200))
        .body,
    );
    expect(d1.tasks.map((t) => t.id)).toEqual(['t_b', 't_c']);
    expect(typeof d1.nextCursor).toBe('string');

    const d2 = TaskList.parse(
      (
        await request(server)
          .get(`/api/workspaces/pagews/tasks?project=PAG&status=open&sort=due&limit=2&cursor=${encodeURIComponent(d1.nextCursor!)}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(d2.tasks.map((t) => t.id)).toEqual(['t_a', 't_d']);
    expect(typeof d2.nextCursor).toBe('string');

    const d3 = TaskList.parse(
      (
        await request(server)
          .get(`/api/workspaces/pagews/tasks?project=PAG&status=open&sort=due&limit=2&cursor=${encodeURIComponent(d2.nextCursor!)}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(d3.tasks.map((t) => t.id)).toEqual(['t_e']);
    expect(d3.nextCursor).toBeNull();

    // Malformed and mismatched-sort cursors return 400 invalid_request
    await request(server)
      .get('/api/workspaces/pagews/tasks?project=PAG&limit=2&cursor=not-valid-base64!!!')
      .set('Cookie', owner.cookie)
      .expect(400)
      .expect({code: 'invalid_request'});
    await request(server)
      .get(`/api/workspaces/pagews/tasks?project=PAG&sort=due&limit=2&cursor=${encodeURIComponent(p1.nextCursor!)}`)
      .set('Cookie', owner.cookie)
      .expect(400)
      .expect({code: 'invalid_request'});
  });

  it('T-67 edits and deletes comments with role permissions, cross-task isolation, and NUL-byte 404 handling', async () => {
    const owner = await signup('Owner', 'cmt-owner@oxygen.dev');
    const admin = await signup('Admin', 'cmt-admin@oxygen.dev');
    const memberA = await signup('Member A', 'cmt-member-a@oxygen.dev');
    const memberB = await signup('Member B', 'cmt-member-b@oxygen.dev');
    const guest = await signup('Guest', 'cmt-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'cmt-outsider@oxygen.dev');

    const server = app.getHttpServer();
    const wsRes = await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'CmtWs', slug: 'cmtws'}).expect(201);
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: wsRes.body.id, userId: admin.id, role: 'admin'},
        {workspaceId: wsRes.body.id, userId: memberA.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: memberB.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: guest.id, role: 'guest'},
      ],
    });
    const projRes = await request(server).post('/api/workspaces/cmtws/projects').set('Cookie', owner.cookie).send({name: 'Cmt', key: 'CMT'}).expect(201);
    const projectId = projRes.body.id as string;

    const task1 = (await request(server).post('/api/workspaces/cmtws/tasks').set('Cookie', owner.cookie).send({projectId, title: 'Task 1'}).expect(201)).body as Task;
    const task2 = (await request(server).post('/api/workspaces/cmtws/tasks').set('Cookie', owner.cookie).send({projectId, title: 'Task 2'}).expect(201)).body as Task;

    const cMemberA = TaskComment.parse(
      (await request(server).post(`/api/workspaces/cmtws/tasks/${task1.key}/comments`).set('Cookie', memberA.cookie).send({body: 'Member A note'}).expect(201)).body,
    );
    const cOwner = TaskComment.parse(
      (await request(server).post(`/api/workspaces/cmtws/tasks/${task1.key}/comments`).set('Cookie', owner.cookie).send({body: 'Owner note'}).expect(201)).body,
    );
    expect(cMemberA.updatedAt).toBeNull();

    // Outsider -> 404; Guest -> 403; other Member -> 403
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', outsider.cookie).send({body: 'Nope'}).expect(404);
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', outsider.cookie).expect(404);
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', guest.cookie).send({body: 'Nope'}).expect(403).expect({code: 'forbidden'});
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', guest.cookie).expect(403).expect({code: 'forbidden'});
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', memberB.cookie).send({body: 'Nope'}).expect(403).expect({code: 'forbidden'});
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', memberB.cookie).expect(403).expect({code: 'forbidden'});

    // Empty body -> 400 invalid_request
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', memberA.cookie).send({body: '   '}).expect(400).expect({code: 'invalid_request'});

    // Missing / cross-task / NUL-byte IDs -> 404
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task2.key}/comments/${cMemberA.id}`).set('Cookie', owner.cookie).send({body: 'Wrong task'}).expect(404).expect({code: 'comment_not_found'});
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task2.key}/comments/${cMemberA.id}`).set('Cookie', owner.cookie).expect(404).expect({code: 'comment_not_found'});
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/missing`).set('Cookie', owner.cookie).send({body: 'Missing'}).expect(404).expect({code: 'comment_not_found'});
    await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/bad%00id`).set('Cookie', owner.cookie).send({body: 'NUL'}).expect(404).expect({code: 'comment_not_found'});
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/bad%00id`).set('Cookie', owner.cookie).expect(404).expect({code: 'comment_not_found'});
    await request(server).delete(`/api/workspaces/cmtws/tasks/CMT%00-1/comments/${cMemberA.id}`).set('Cookie', owner.cookie).expect(404).expect({code: 'task_not_found'});

    // Author (Member A) edits own comment -> 200 with updatedAt set
    const editedByAuthor = TaskComment.parse(
      (await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', memberA.cookie).send({body: 'Member A edited'}).expect(200)).body,
    );
    expect(editedByAuthor.body).toBe('Member A edited');
    expect(typeof editedByAuthor.updatedAt).toBe('string');

    // Admin edits Owner's comment -> 200
    const editedByAdmin = TaskComment.parse(
      (await request(server).patch(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cOwner.id}`).set('Cookie', admin.cookie).send({body: 'Admin moderated'}).expect(200)).body,
    );
    expect(editedByAdmin.body).toBe('Admin moderated');

    // Author deletes own comment -> 204
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cMemberA.id}`).set('Cookie', memberA.cookie).expect(204);
    expect(await prisma.taskComment.findUnique({where: {id: cMemberA.id}})).toBeNull();

    // Owner deletes remaining comment -> 204
    await request(server).delete(`/api/workspaces/cmtws/tasks/${task1.key}/comments/${cOwner.id}`).set('Cookie', owner.cookie).expect(204);
    const detailAfter = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/cmtws/tasks/${task1.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detailAfter.comments).toHaveLength(0);
  });

  it('T-68 stores optional estimates, auto-watches on create/assign/comment, toggles watch/unwatch, and cleans up on member removal', async () => {
    const server = app.getHttpServer();
    const owner = await signup('EstOwner', 'est-owner@oxygen.dev');
    const memberA = await signup('EstMemberA', 'est-member-a@oxygen.dev');
    const memberB = await signup('EstMemberB', 'est-member-b@oxygen.dev');
    const memberC = await signup('EstMemberC', 'est-member-c@oxygen.dev');
    const guest = await signup('EstGuest', 'est-guest@oxygen.dev');
    const outsider = await signup('EstOutsider', 'est-outsider@oxygen.dev');

    const wsRes = await request(server)
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'EstWs', slug: 'estws'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: memberA.id, role: 'member'},
        {workspaceId, userId: memberB.id, role: 'member'},
        {workspaceId, userId: memberC.id, role: 'member'},
        {workspaceId, userId: guest.id, role: 'guest'},
      ],
    });

    const projRes = await request(server)
      .post('/api/workspaces/estws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Estimates', key: 'EST'})
      .expect(201);
    const projectId = projRes.body.id as string;

    // Invalid estimates rejected with 400
    await request(server)
      .post('/api/workspaces/estws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Negative', estimate: -1})
      .expect(400)
      .expect({code: 'invalid_request'});
    await request(server)
      .post('/api/workspaces/estws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Too big', estimate: 1001})
      .expect(400)
      .expect({code: 'invalid_request'});
    await request(server)
      .post('/api/workspaces/estws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Float', estimate: 2.5})
      .expect(400)
      .expect({code: 'invalid_request'});

    // Create task with estimate=5 and initial assignee=memberA -> auto-watches creator (owner) and assignee (memberA)
    const task1 = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/estws/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId, title: 'Sized task', assigneeId: memberA.id, estimate: 5})
          .expect(201)
      ).body,
    );
    expect(task1.estimate).toBe(5);

    const detail1 = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/estws/tasks/${task1.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detail1.task.estimate).toBe(5);
    expect(new Set(detail1.watcherIds)).toEqual(new Set([owner.id, memberA.id]));

    // Update estimate to 0, then clear to null; reassign to memberB -> auto-watches memberB
    const updated0 = Task.parse(
      (
        await request(server)
          .patch(`/api/workspaces/estws/tasks/${task1.key}`)
          .set('Cookie', owner.cookie)
          .send({estimate: 0, assigneeId: memberB.id})
          .expect(200)
      ).body,
    );
    expect(updated0.estimate).toBe(0);

    const cleared = Task.parse(
      (
        await request(server)
          .patch(`/api/workspaces/estws/tasks/${task1.key}`)
          .set('Cookie', owner.cookie)
          .send({estimate: null})
          .expect(200)
      ).body,
    );
    expect(cleared.estimate).toBeNull();

    // Reject invalid estimate on update
    await request(server)
      .patch(`/api/workspaces/estws/tasks/${task1.key}`)
      .set('Cookie', owner.cookie)
      .send({estimate: 1001})
      .expect(400)
      .expect({code: 'invalid_request'});

    // Comment by memberC -> auto-watches memberC
    await request(server)
      .post(`/api/workspaces/estws/tasks/${task1.key}/comments`)
      .set('Cookie', memberC.cookie)
      .send({body: 'Following up'})
      .expect(201);

    const detailAfterAuto = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/estws/tasks/${task1.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(new Set(detailAfterAuto.watcherIds)).toEqual(new Set([owner.id, memberA.id, memberB.id, memberC.id]));

    // Second task: bulkUpdate assignee -> auto-watches new assignee
    const task2 = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/estws/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId, title: 'Bulk watch task'})
          .expect(201)
      ).body,
    );
    expect(task2.estimate).toBeNull();

    await request(server)
      .patch('/api/workspaces/estws/tasks')
      .set('Cookie', owner.cookie)
      .send({taskIds: [task2.id], assigneeId: memberB.id})
      .expect(200);

    const detail2 = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/estws/tasks/${task2.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(new Set(detail2.watcherIds)).toEqual(new Set([owner.id, memberB.id]));

    // Manual watch/unwatch: Guest can watch & unwatch (idempotent), outsider / unknown key / NUL byte -> 404
    await request(server).post(`/api/workspaces/estws/tasks/${task2.key}/watch`).set('Cookie', outsider.cookie).expect(404);
    await request(server).delete(`/api/workspaces/estws/tasks/${task2.key}/watch`).set('Cookie', outsider.cookie).expect(404);
    await request(server).post('/api/workspaces/estws/tasks/EST-999/watch').set('Cookie', owner.cookie).expect(404);
    await request(server).delete('/api/workspaces/estws/tasks/EST-999/watch').set('Cookie', owner.cookie).expect(404);
    await request(server).post('/api/workspaces/estws/tasks/EST%00-1/watch').set('Cookie', owner.cookie).expect(404);
    await request(server).delete('/api/workspaces/estws/tasks/EST%00-1/watch').set('Cookie', owner.cookie).expect(404);

    const guestWatch1 = TaskWatchersResponse.parse(
      (await request(server).post(`/api/workspaces/estws/tasks/${task2.key}/watch`).set('Cookie', guest.cookie).expect(200)).body,
    );
    expect(new Set(guestWatch1.watcherIds)).toEqual(new Set([owner.id, memberB.id, guest.id]));

    // Idempotent second watch
    const guestWatch2 = TaskWatchersResponse.parse(
      (await request(server).post(`/api/workspaces/estws/tasks/${task2.key}/watch`).set('Cookie', guest.cookie).expect(200)).body,
    );
    expect(guestWatch2.watcherIds).toHaveLength(3);

    // Guest unwatches
    const guestUnwatch = TaskWatchersResponse.parse(
      (await request(server).delete(`/api/workspaces/estws/tasks/${task2.key}/watch`).set('Cookie', guest.cookie).expect(200)).body,
    );
    expect(new Set(guestUnwatch.watcherIds)).toEqual(new Set([owner.id, memberB.id]));

    // Removing memberB from workspace cleans up their TaskWatcher rows across the workspace
    await request(server)
      .delete(`/api/workspaces/estws/members/${memberB.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);

    const detail1AfterRemove = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/estws/tasks/${task1.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detail1AfterRemove.watcherIds).not.toContain(memberB.id);
    const detail2AfterRemove = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/estws/tasks/${task2.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detail2AfterRemove.watcherIds).not.toContain(memberB.id);
  });

  it('T-69: supports 1-level subtasks (D-14), progress rollup, invalid_parent rejection, and SetNull on parent delete', async () => {
    const server = app.getHttpServer();
    const owner = await signup('Subtask Owner', 'subtask-owner@oxygen.dev');

    await request(server)
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'SubWs', slug: 'subws'})
      .expect(201);

    const projA = (
      await request(server)
        .post('/api/workspaces/subws/projects')
        .set('Cookie', owner.cookie)
        .send({name: 'Alpha', key: 'ALP'})
        .expect(201)
    ).body as {id: string};

    const projB = (
      await request(server)
        .post('/api/workspaces/subws/projects')
        .set('Cookie', owner.cookie)
        .send({name: 'Beta', key: 'BET'})
        .expect(201)
    ).body as {id: string};

    const parent = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/subws/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projA.id, title: 'Parent task'})
          .expect(201)
      ).body,
    );
    expect(parent.parentId).toBeNull();
    expect(parent.subtaskCount).toBe(0);
    expect(parent.subtaskDoneCount).toBe(0);

    // Create two subtasks under parent
    const sub1 = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/subws/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projA.id, parentId: parent.id, title: 'Subtask 1'})
          .expect(201)
      ).body,
    );
    expect(sub1.parentId).toBe(parent.id);
    expect(sub1.subtaskCount).toBe(0);
    expect(sub1.subtaskDoneCount).toBe(0);

    const sub2 = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/subws/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projA.id, parentId: parent.id, title: 'Subtask 2'})
          .expect(201)
      ).body,
    );
    expect(sub2.parentId).toBe(parent.id);

    // Reject depth > 1 (subtask under a subtask)
    await request(server)
      .post('/api/workspaces/subws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: projA.id, parentId: sub1.id, title: 'Grandchild'})
      .expect(400)
      .expect({code: 'invalid_parent'});

    // Reject cross-project parent
    await request(server)
      .post('/api/workspaces/subws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: projB.id, parentId: parent.id, title: 'Cross-project child'})
      .expect(400)
      .expect({code: 'invalid_parent'});

    // Reject unknown parent
    await request(server)
      .post('/api/workspaces/subws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: projA.id, parentId: 'nonexistent_parent_id', title: 'Orphan'})
      .expect(400)
      .expect({code: 'invalid_parent'});

    // Detail & list show 0/2 rollup and subtasks in creation order
    const detail0 = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/subws/tasks/${parent.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detail0.task.subtaskCount).toBe(2);
    expect(detail0.task.subtaskDoneCount).toBe(0);
    expect(detail0.subtasks.map((s) => s.id)).toEqual([sub1.id, sub2.id]);

    const list0 = TaskList.parse(
      (await request(server).get('/api/workspaces/subws/tasks?project=ALP').set('Cookie', owner.cookie).expect(200)).body,
    );
    const listedParent0 = list0.tasks.find((t) => t.id === parent.id)!;
    expect(listedParent0.subtaskCount).toBe(2);
    expect(listedParent0.subtaskDoneCount).toBe(0);

    // Complete sub1 -> parent rollup becomes 1/2
    await request(server)
      .patch(`/api/workspaces/subws/tasks/${sub1.key}`)
      .set('Cookie', owner.cookie)
      .send({statusId: 'done'})
      .expect(200);

    const detail1 = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/subws/tasks/${parent.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detail1.task.subtaskCount).toBe(2);
    expect(detail1.task.subtaskDoneCount).toBe(1);

    const list1 = TaskList.parse(
      (await request(server).get('/api/workspaces/subws/tasks?project=ALP&limit=10').set('Cookie', owner.cookie).expect(200)).body,
    );
    const listedParent1 = list1.tasks.find((t) => t.id === parent.id)!;
    expect(listedParent1.subtaskCount).toBe(2);
    expect(listedParent1.subtaskDoneCount).toBe(1);

    // Delete sub1 -> parent rollup becomes 0/1
    await request(server).delete(`/api/workspaces/subws/tasks/${sub1.key}`).set('Cookie', owner.cookie).expect(204);
    const detailAfterSubDelete = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/subws/tasks/${parent.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detailAfterSubDelete.task.subtaskCount).toBe(1);
    expect(detailAfterSubDelete.task.subtaskDoneCount).toBe(0);
    expect(detailAfterSubDelete.subtasks.map((s) => s.id)).toEqual([sub2.id]);

    // Delete parent -> sub2 survives with parentId === null (onDelete: SetNull)
    await request(server).delete(`/api/workspaces/subws/tasks/${parent.key}`).set('Cookie', owner.cookie).expect(204);
    const sub2AfterParentDelete = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/subws/tasks/${sub2.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(sub2AfterParentDelete.task.parentId).toBeNull();
  });

  it('T-70: manages acyclic task dependencies (blocks, blocked_by, relates_to), cycle checks, blockedByCount, roles, and cascade delete', async () => {
    const server = app.getHttpServer();
    const owner = await signup('Owner', 'dep-owner@example.com');
    const guest = await signup('Guest', 'dep-guest@example.com');
    const otherOwner = await signup('Other', 'dep-other@example.com');

    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'Dep WS', slug: 'depws'}).expect(201);
    await request(server).post('/api/workspaces').set('Cookie', otherOwner.cookie).send({name: 'Other WS', slug: 'otherdepws'}).expect(201);

    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'depws'}});
    await prisma.workspaceMember.create({data: {workspaceId: ws.id, userId: guest.id, role: 'guest'}});

    const proj = (
      await request(server).post('/api/workspaces/depws/projects').set('Cookie', owner.cookie).send({name: 'Dep', key: 'DEP'}).expect(201)
    ).body;
    const otherProj = (
      await request(server)
        .post('/api/workspaces/otherdepws/projects')
        .set('Cookie', otherOwner.cookie)
        .send({name: 'Other', key: 'OTH'})
        .expect(201)
    ).body;

    const taskA = Task.parse(
      (await request(server).post('/api/workspaces/depws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'Task A'}).expect(201))
        .body,
    );
    const taskB = Task.parse(
      (await request(server).post('/api/workspaces/depws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'Task B'}).expect(201))
        .body,
    );
    const taskC = Task.parse(
      (await request(server).post('/api/workspaces/depws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'Task C'}).expect(201))
        .body,
    );
    const foreignTask = Task.parse(
      (
        await request(server)
          .post('/api/workspaces/otherdepws/tasks')
          .set('Cookie', otherOwner.cookie)
          .send({projectId: otherProj.id, title: 'Foreign'})
          .expect(201)
      ).body,
    );

    // Self-link rejected (400)
    const selfRes = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
      .set('Cookie', owner.cookie)
      .send({targetKey: taskA.key, type: 'blocks'})
      .expect(400);
    expect(selfRes.body).toEqual({code: 'invalid_request'});

    // Cross-workspace target rejected (404)
    const crossRes = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
      .set('Cookie', owner.cookie)
      .send({targetKey: foreignTask.key, type: 'blocks'})
      .expect(404);
    expect(crossRes.body).toEqual({code: 'task_not_found'});

    // Guest cannot add dependency (403)
    const guestAdd = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
      .set('Cookie', guest.cookie)
      .send({targetKey: taskB.key, type: 'blocks'})
      .expect(403);
    expect(guestAdd.body).toEqual({code: 'forbidden'});

    // A blocks B
    const depsA1 = TaskDependencies.parse(
      (
        await request(server)
          .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
          .set('Cookie', owner.cookie)
          .send({targetKey: taskB.key, type: 'blocks'})
          .expect(201)
      ).body,
    );
    expect(depsA1.blocks).toHaveLength(1);
    expect(depsA1.blocks[0]!.key).toBe(taskB.key);

    // Idempotent duplicate A blocks B does not create second row
    const depsA1Dup = TaskDependencies.parse(
      (
        await request(server)
          .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
          .set('Cookie', owner.cookie)
          .send({targetKey: taskB.key, type: 'blocks'})
          .expect(201)
      ).body,
    );
    expect(depsA1Dup.blocks).toHaveLength(1);

    // Direct 2-node cycle B blocks A -> 409 dependency_cycle
    const directCycle = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskB.key}/dependencies`)
      .set('Cookie', owner.cookie)
      .send({targetKey: taskA.key, type: 'blocks'})
      .expect(409);
    expect(directCycle.body).toEqual({code: 'dependency_cycle'});

    // C blocked_by B normalizes to B blocks C
    const depsC1 = TaskDependencies.parse(
      (
        await request(server)
          .post(`/api/workspaces/depws/tasks/${taskC.key}/dependencies`)
          .set('Cookie', owner.cookie)
          .send({targetKey: taskB.key, type: 'blocked_by'})
          .expect(201)
      ).body,
    );
    expect(depsC1.blockedBy).toHaveLength(1);
    expect(depsC1.blockedBy[0]!.key).toBe(taskB.key);

    // Transitive 3-node cycle C blocks A (and A blocked_by C) -> 409 dependency_cycle
    const transCycle1 = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskC.key}/dependencies`)
      .set('Cookie', owner.cookie)
      .send({targetKey: taskA.key, type: 'blocks'})
      .expect(409);
    expect(transCycle1.body).toEqual({code: 'dependency_cycle'});

    const transCycle2 = await request(server)
      .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
      .set('Cookie', owner.cookie)
      .send({targetKey: taskC.key, type: 'blocked_by'})
      .expect(409);
    expect(transCycle2.body).toEqual({code: 'dependency_cycle'});

    // Symmetric relates_to deduplicates regardless of direction
    const relFromA = TaskDependencies.parse(
      (
        await request(server)
          .post(`/api/workspaces/depws/tasks/${taskA.key}/dependencies`)
          .set('Cookie', owner.cookie)
          .send({targetKey: taskC.key, type: 'relates_to'})
          .expect(201)
      ).body,
    );
    expect(relFromA.relatesTo).toHaveLength(1);
    expect(relFromA.relatesTo[0]!.key).toBe(taskC.key);

    const relFromC = TaskDependencies.parse(
      (
        await request(server)
          .post(`/api/workspaces/depws/tasks/${taskC.key}/dependencies`)
          .set('Cookie', owner.cookie)
          .send({targetKey: taskA.key, type: 'relates_to'})
          .expect(201)
      ).body,
    );
    expect(relFromC.relatesTo).toHaveLength(1);
    expect(relFromC.relatesTo[0]!.id).toBe(relFromA.relatesTo[0]!.id);

    // blockedByCount on listTasks and getTaskDetail
    const listBefore = TaskList.parse(
      (await request(server).get('/api/workspaces/depws/tasks?project=DEP').set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(listBefore.tasks.find((t) => t.id === taskA.id)!.blockedByCount).toBe(0);
    expect(listBefore.tasks.find((t) => t.id === taskB.id)!.blockedByCount).toBe(1);
    expect(listBefore.tasks.find((t) => t.id === taskC.id)!.blockedByCount).toBe(1);

    // Completing blocker A drops B's blockedByCount to 0 (both detail and list)
    await request(server)
      .patch(`/api/workspaces/depws/tasks/${taskA.key}`)
      .set('Cookie', owner.cookie)
      .send({statusId: 'done'})
      .expect(200);

    const detailB = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/depws/tasks/${taskB.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detailB.task.blockedByCount).toBe(0);
    expect(detailB.dependencies.blockedBy).toHaveLength(1);
    expect(detailB.dependencies.blocks).toHaveLength(1);

    // Bulk completing B drops C's blockedByCount to 0
    const bulkRes = TaskList.parse(
      (
        await request(server)
          .patch('/api/workspaces/depws/tasks')
          .set('Cookie', owner.cookie)
          .send({taskIds: [taskB.id, taskC.id], statusId: 'done'})
          .expect(200)
      ).body,
    );
    expect(bulkRes.tasks.find((t) => t.id === taskC.id)!.blockedByCount).toBe(0);

    // Guest cannot delete dependency (403)
    const depId = depsA1.blocks[0]!.id;
    await request(server)
      .delete(`/api/workspaces/depws/tasks/${taskA.key}/dependencies/${depId}`)
      .set('Cookie', guest.cookie)
      .expect(403);

    // Deleting dependency via unrelated task C returns 404
    const wrongTaskDel = await request(server)
      .delete(`/api/workspaces/depws/tasks/${taskC.key}/dependencies/${depId}`)
      .set('Cookie', owner.cookie)
      .expect(404);
    expect(wrongTaskDel.body).toEqual({code: 'dependency_not_found'});

    // Owner deletes dependency via taskA -> 204
    await request(server)
      .delete(`/api/workspaces/depws/tasks/${taskA.key}/dependencies/${depId}`)
      .set('Cookie', owner.cookie)
      .expect(204);

    // Deleting taskB cascades its remaining dependency with taskC
    await request(server).delete(`/api/workspaces/depws/tasks/${taskB.key}`).set('Cookie', owner.cookie).expect(204);
    const detailCAfterDel = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/depws/tasks/${taskC.key}`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(detailCAfterDel.dependencies.blockedBy).toHaveLength(0);
    expect(detailCAfterDel.dependencies.relatesTo).toHaveLength(1);
  });

  it('T-72: isolates private-project tasks, comments, watches, and cross-project dependencies with 404 (D-13)', async () => {
    const server = app.getHttpServer();
    const owner = await signup('Owner', 'privt-owner@example.com');
    const admin = await signup('Admin', 'privt-admin@example.com');
    const member = await signup('Member', 'privt-member@example.com');

    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'PrivT WS', slug: 'privtws'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'privtws'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
      ],
    });

    const pubProj = (
      await request(server)
        .post('/api/workspaces/privtws/projects')
        .set('Cookie', owner.cookie)
        .send({name: 'Public', key: 'PUB'})
        .expect(201)
    ).body;
    const privProj = (
      await request(server)
        .post('/api/workspaces/privtws/projects')
        .set('Cookie', owner.cookie)
        .send({name: 'Secret', key: 'SEC', visibility: 'private'})
        .expect(201)
    ).body;

    const pubTask = Task.parse(
      (await request(server).post('/api/workspaces/privtws/tasks').set('Cookie', owner.cookie).send({projectId: pubProj.id, title: 'Public Task'}).expect(201)).body,
    );
    const privTask = Task.parse(
      (await request(server).post('/api/workspaces/privtws/tasks').set('Cookie', owner.cookie).send({projectId: privProj.id, title: 'Secret Task'}).expect(201)).body,
    );
    const comment = (
      await request(server)
        .post(`/api/workspaces/privtws/tasks/${privTask.key}/comments`)
        .set('Cookie', owner.cookie)
        .send({body: 'Top secret comment'})
        .expect(201)
    ).body;

    // Owner creates cross-project dependency: SEC-1 blocks PUB-1
    const depRes = (
      await request(server)
        .post(`/api/workspaces/privtws/tasks/${privTask.key}/dependencies`)
        .set('Cookie', owner.cookie)
        .send({targetKey: pubTask.key, type: 'blocks'})
        .expect(201)
    ).body;
    const depId = depRes.blocks[0].id as string;

    // Owner sees SEC-1 in list, detail, and as blocker on PUB-1
    const ownerList = TaskList.parse(
      (await request(server).get('/api/workspaces/privtws/tasks').set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(ownerList.tasks.map((t) => t.key)).toContain(privTask.key);
    expect(ownerList.tasks.find((t) => t.id === pubTask.id)!.blockedByCount).toBe(1);

    // Non-member Admin & Member (D-13): cannot see SEC-1 anywhere and get 404 on every read/write/dep/comment/watch
    for (const user of [admin, member]) {
      const list = TaskList.parse(
        (await request(server).get('/api/workspaces/privtws/tasks').set('Cookie', user.cookie).expect(200)).body,
      );
      expect(list.tasks.map((t) => t.key)).not.toContain(privTask.key);
      // Cross-project blockedByCount & dependencies on PUB-1 must NOT leak SEC-1
      expect(list.tasks.find((t) => t.id === pubTask.id)!.blockedByCount).toBe(0);

      const pubDetail = TaskDetail.parse(
        (await request(server).get(`/api/workspaces/privtws/tasks/${pubTask.key}`).set('Cookie', user.cookie).expect(200)).body,
      );
      expect(pubDetail.task.blockedByCount).toBe(0);
      expect(pubDetail.dependencies.blockedBy).toHaveLength(0);

      await request(server).get(`/api/workspaces/privtws/tasks/${privTask.key}`).set('Cookie', user.cookie).expect(404).expect({code: 'task_not_found'});
      await request(server).post('/api/workspaces/privtws/tasks').set('Cookie', user.cookie).send({projectId: privProj.id, title: 'Blocked'}).expect(404).expect({code: 'project_not_found'});
      await request(server).patch(`/api/workspaces/privtws/tasks/${privTask.key}`).set('Cookie', user.cookie).send({title: 'Hacked'}).expect(404).expect({code: 'task_not_found'});
      await request(server).patch('/api/workspaces/privtws/tasks').set('Cookie', user.cookie).send({taskIds: [privTask.id], statusId: 'done'}).expect(404).expect({code: 'task_not_found'});
      await request(server).post(`/api/workspaces/privtws/tasks/${privTask.key}/comments`).set('Cookie', user.cookie).send({body: 'Nope'}).expect(404).expect({code: 'task_not_found'});
      await request(server).patch(`/api/workspaces/privtws/tasks/${privTask.key}/comments/${comment.id}`).set('Cookie', user.cookie).send({body: 'Nope'}).expect(404).expect({code: 'task_not_found'});
      await request(server).delete(`/api/workspaces/privtws/tasks/${privTask.key}/comments/${comment.id}`).set('Cookie', user.cookie).expect(404).expect({code: 'task_not_found'});
      await request(server).post(`/api/workspaces/privtws/tasks/${privTask.key}/watch`).set('Cookie', user.cookie).expect(404).expect({code: 'task_not_found'});
      await request(server).delete(`/api/workspaces/privtws/tasks/${privTask.key}/watch`).set('Cookie', user.cookie).expect(404).expect({code: 'task_not_found'});
      await request(server).post(`/api/workspaces/privtws/tasks/${pubTask.key}/dependencies`).set('Cookie', user.cookie).send({targetKey: privTask.key, type: 'relates_to'}).expect(404).expect({code: 'task_not_found'});
      await request(server).delete(`/api/workspaces/privtws/tasks/${pubTask.key}/dependencies/${depId}`).set('Cookie', user.cookie).expect(404).expect({code: 'dependency_not_found'});
      await request(server).delete(`/api/workspaces/privtws/tasks/${privTask.key}`).set('Cookie', user.cookie).expect(404).expect({code: 'task_not_found'});
    }

    // Add Member to SEC -> Member now sees SEC-1 and cross-project blocker on PUB-1
    await request(server)
      .post('/api/workspaces/privtws/projects/SEC/members')
      .set('Cookie', owner.cookie)
      .send({userId: member.id})
      .expect(201);

    const memberDetail = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/privtws/tasks/${privTask.key}`).set('Cookie', member.cookie).expect(200)).body,
    );
    expect(memberDetail.task.key).toBe(privTask.key);
    const memberPubDetail = TaskDetail.parse(
      (await request(server).get(`/api/workspaces/privtws/tasks/${pubTask.key}`).set('Cookie', member.cookie).expect(200)).body,
    );
    expect(memberPubDetail.task.blockedByCount).toBe(1);
    expect(memberPubDetail.dependencies.blockedBy).toHaveLength(1);
  });
});
