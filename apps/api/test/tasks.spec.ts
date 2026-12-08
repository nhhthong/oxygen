import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {Task, TaskComment, TaskDetail, TaskList} from '@oxygen-pm/shared';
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
});
