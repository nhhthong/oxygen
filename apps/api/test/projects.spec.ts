import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {DEFAULT_TASK_STATUSES, ProjectDetail, ProjectList, ProjectSummary} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {StorageService} from '../src/files/storage';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-36 projects, project members, and default task statuses', () => {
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

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    await app.init();
  });

  beforeEach(async () => {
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
  });

  afterAll(async () => {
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
    await app.close();
  });

  it('creates projects with 6 default statuses, picks unused color, rejects duplicate key, and enforces 404 for non-members', async () => {
    const owner = await signup('Owner', 'proj-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'proj-outsider@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Oxygen', slug: 'oxygen'})
      .expect(201);

    const createRes = await request(app.getHttpServer())
      .post('/api/workspaces/oxygen/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Core Platform', key: 'OXY', description: 'Main backend'})
      .expect(201);
    const created = ProjectSummary.parse(createRes.body);
    expect(created.key).toBe('OXY');
    expect(created.color).toBe('blue'); // 'green' is used by sample GS project
    expect(created.leadId).toBe(owner.id);
    expect(created.memberIds).toEqual([owner.id]);

    // Duplicate key -> 409 project_key_taken
    await request(app.getHttpServer())
      .post('/api/workspaces/oxygen/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Duplicate', key: 'OXY'})
      .expect(409)
      .expect({code: 'project_key_taken'});

    // List projects
    const listRes = await request(app.getHttpServer())
      .get('/api/workspaces/oxygen/projects')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(ProjectList.parse(listRes.body).projects.map((p) => p.key)).toEqual(['GS', 'OXY']);

    // Detail includes 6 default statuses in order with matching ids
    const detailRes = await request(app.getHttpServer())
      .get('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', owner.cookie)
      .expect(200);
    const detail = ProjectDetail.parse(detailRes.body);
    expect(detail.statuses).toEqual(DEFAULT_TASK_STATUSES);

    // Unknown project or null-byte key -> 404 project_not_found
    await request(app.getHttpServer())
      .get('/api/workspaces/oxygen/projects/NOPE')
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'project_not_found'});
    await request(app.getHttpServer())
      .get('/api/workspaces/oxygen/projects/OXY%00')
      .set('Cookie', owner.cookie)
      .expect(404);

    // Concurrent creates pick distinct unused colors
    const [p1, p2, p3] = await Promise.all([
      request(app.getHttpServer()).post('/api/workspaces/oxygen/projects').set('Cookie', owner.cookie).send({name: 'P1', key: 'P1'}),
      request(app.getHttpServer()).post('/api/workspaces/oxygen/projects').set('Cookie', owner.cookie).send({name: 'P2', key: 'P2'}),
      request(app.getHttpServer()).post('/api/workspaces/oxygen/projects').set('Cookie', owner.cookie).send({name: 'P3', key: 'P3'}),
    ]);
    expect([p1.status, p2.status, p3.status]).toEqual([201, 201, 201]);
    expect(new Set([p1.body.color, p2.body.color, p3.body.color]).size).toBe(3);

    // Non-member -> 404 workspace_not_found
    await request(app.getHttpServer()).get('/api/workspaces/oxygen/projects').set('Cookie', outsider.cookie).expect(404);
    await request(app.getHttpServer())
      .post('/api/workspaces/oxygen/projects')
      .set('Cookie', outsider.cookie)
      .send({name: 'Hack', key: 'HCK'})
      .expect(404);
    await request(app.getHttpServer())
      .get('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', outsider.cookie)
      .expect(404);

    // T-56: Guest gets 403 forbidden on create, retains 200 read access
    const guest = await signup('Guest', 'proj-guest@oxygen.dev');
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'oxygen'}});
    await prisma.workspaceMember.create({data: {workspaceId: ws.id, userId: guest.id, role: 'guest'}});
    await request(app.getHttpServer())
      .post('/api/workspaces/oxygen/projects')
      .set('Cookie', guest.cookie)
      .send({name: 'Guest Proj', key: 'GST'})
      .expect(403)
      .expect({code: 'forbidden'});
    await request(app.getHttpServer()).get('/api/workspaces/oxygen/projects').set('Cookie', guest.cookie).expect(200);
    await request(app.getHttpServer()).get('/api/workspaces/oxygen/projects/OXY').set('Cookie', guest.cookie).expect(200);
  });

  it('T-57 updates and archives projects for Owners/Admins, validates leadId, and rejects Members/Guests/outsiders', async () => {
    const owner = await signup('Owner', 'edit-owner@oxygen.dev');
    const admin = await signup('Admin', 'edit-admin@oxygen.dev');
    const member = await signup('Member', 'edit-member@oxygen.dev');
    const guest = await signup('Guest', 'edit-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'edit-outsider@oxygen.dev');

    await request(app.getHttpServer()).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'Oxygen', slug: 'oxygen'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'oxygen'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
        {workspaceId: ws.id, userId: guest.id, role: 'guest'},
      ],
    });
    await request(app.getHttpServer())
      .post('/api/workspaces/oxygen/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Core Platform', key: 'OXY', description: 'Initial'})
      .expect(201);

    // Owner updates metadata and ignores immutable key
    const editRes = await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', owner.cookie)
      .send({
        key: 'HACKED',
        name: 'Core Platform v2',
        description: 'Updated description',
        color: 'purple',
        leadId: member.id,
        startDate: '2026-01-10',
        endDate: '2026-06-30',
      })
      .expect(200);
    const updated = ProjectSummary.parse(editRes.body);
    expect(updated).toMatchObject({
      key: 'OXY',
      name: 'Core Platform v2',
      description: 'Updated description',
      status: 'active',
      color: 'purple',
      leadId: member.id,
      startDate: '2026-01-10',
      endDate: '2026-06-30',
    });

    // Admin archives project and clears lead/dates
    const archiveRes = await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', admin.cookie)
      .send({status: 'archived', leadId: null, startDate: null, endDate: null})
      .expect(200);
    expect(ProjectSummary.parse(archiveRes.body)).toMatchObject({
      status: 'archived',
      leadId: null,
      startDate: null,
      endDate: null,
    });

    // Invalid leadId (outsider or empty string) -> 400 invalid_lead
    await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', owner.cookie)
      .send({leadId: outsider.id})
      .expect(400)
      .expect({code: 'invalid_lead'});
    await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', owner.cookie)
      .send({leadId: ''})
      .expect(400)
      .expect({code: 'invalid_lead'});

    // Member and Guest -> 403 forbidden
    for (const cookie of [member.cookie, guest.cookie]) {
      await request(app.getHttpServer())
        .patch('/api/workspaces/oxygen/projects/OXY')
        .set('Cookie', cookie)
        .send({name: 'Blocked'})
        .expect(403)
        .expect({code: 'forbidden'});
    }

    // Outsider -> 404 workspace_not_found; unknown or null-byte key -> 404 project_not_found
    await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY')
      .set('Cookie', outsider.cookie)
      .send({name: 'No access'})
      .expect(404);
    await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/NOPE')
      .set('Cookie', owner.cookie)
      .send({name: 'Missing'})
      .expect(404)
      .expect({code: 'project_not_found'});
    await request(app.getHttpServer())
      .patch('/api/workspaces/oxygen/projects/OXY%00')
      .set('Cookie', owner.cookie)
      .send({name: 'Null byte'})
      .expect(404)
      .expect({code: 'project_not_found'});
  });

  it('T-58 deletes projects for Owners/Admins, cascades rows, cleans storage, handles errors, and serializes concurrent deletes', async () => {
    const owner = await signup('Owner', 'delp-owner@oxygen.dev');
    const admin = await signup('Admin', 'delp-admin@oxygen.dev');
    const member = await signup('Member', 'delp-member@oxygen.dev');
    const guest = await signup('Guest', 'delp-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'delp-outsider@oxygen.dev');

    const server = app.getHttpServer();
    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'DelP', slug: 'delp'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'delp'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
        {workspaceId: ws.id, userId: guest.id, role: 'guest'},
      ],
    });

    const p1Res = await request(server).post('/api/workspaces/delp/projects').set('Cookie', owner.cookie).send({name: 'P1', key: 'P1'}).expect(201);
    const p2Res = await request(server).post('/api/workspaces/delp/projects').set('Cookie', owner.cookie).send({name: 'P2', key: 'P2'}).expect(201);
    const p3Res = await request(server).post('/api/workspaces/delp/projects').set('Cookie', owner.cookie).send({name: 'P3', key: 'P3'}).expect(201);
    const p1Id = p1Res.body.id as string;
    const p2Id = p2Res.body.id as string;

    // Create task + comment + attachment on P1
    const t1 = (await request(server).post('/api/workspaces/delp/tasks').set('Cookie', owner.cookie).send({projectId: p1Id, title: 'T1'}).expect(201)).body;
    await request(server).post(`/api/workspaces/delp/tasks/${t1.key}/comments`).set('Cookie', owner.cookie).send({body: 'comment'}).expect(201);
    const presign = await request(server)
      .post(`/api/workspaces/delp/tasks/${t1.key}/attachments/presign`)
      .set('Cookie', owner.cookie)
      .send({filename: 'spec.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(200);
    await request(server).put(presign.body.uploadUrl).set('content-type', 'text/plain').send('hello').expect(200);
    await request(server)
      .post(`/api/workspaces/delp/tasks/${t1.key}/attachments`)
      .set('Cookie', owner.cookie)
      .send({objectKey: presign.body.objectKey, filename: 'spec.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(201);
    expect(await storage.size(presign.body.objectKey)).toBe(5);

    // Member & Guest -> 403 forbidden; outsider -> 404; missing & null-byte -> 404 project_not_found
    for (const cookie of [member.cookie, guest.cookie]) {
      await request(server).delete('/api/workspaces/delp/projects/P1').set('Cookie', cookie).expect(403).expect({code: 'forbidden'});
    }
    await request(server).delete('/api/workspaces/delp/projects/P1').set('Cookie', outsider.cookie).expect(404);
    await request(server).delete('/api/workspaces/delp/projects/NOPE').set('Cookie', owner.cookie).expect(404).expect({code: 'project_not_found'});
    await request(server).delete('/api/workspaces/delp/projects/P1%00').set('Cookie', owner.cookie).expect(404).expect({code: 'project_not_found'});

    // Owner deletes P1 -> 204 + DB cascade + stored file removed
    await request(server).delete('/api/workspaces/delp/projects/P1').set('Cookie', owner.cookie).expect(204);
    expect(await prisma.project.findUnique({where: {id: p1Id}})).toBeNull();
    expect(await prisma.projectMember.count({where: {projectId: p1Id}})).toBe(0);
    expect(await prisma.taskStatus.count({where: {projectId: p1Id}})).toBe(0);
    expect(await prisma.task.count({where: {projectId: p1Id}})).toBe(0);
    expect(await prisma.taskComment.count({where: {taskId: t1.id}})).toBe(0);
    expect(await prisma.taskActivity.count({where: {taskId: t1.id}})).toBe(0);
    expect(await prisma.taskAttachment.count({where: {taskId: t1.id}})).toBe(0);
    expect(await storage.size(presign.body.objectKey)).toBeNull();

    // Admin deletes P2 even when storage.delete throws -> 204 (post-commit)
    const t2 = (await request(server).post('/api/workspaces/delp/tasks').set('Cookie', admin.cookie).send({projectId: p2Id, title: 'T2'}).expect(201)).body;
    await prisma.taskAttachment.create({
      data: {taskId: t2.id, objectKey: 'fail/proj-key.txt', filename: 'f.txt', contentType: 'text/plain', sizeBytes: 1, uploaderId: admin.id},
    });
    const spy = vi.spyOn(storage, 'delete').mockRejectedValueOnce(new Error('storage unavailable'));
    await request(server).delete('/api/workspaces/delp/projects/P2').set('Cookie', admin.cookie).expect(204);
    expect(spy).toHaveBeenCalledWith('fail/proj-key.txt');
    expect(await prisma.project.findUnique({where: {id: p2Id}})).toBeNull();
    spy.mockRestore();

    // Concurrent double-delete on P3 -> one 204, one 404
    const [d1, d2] = await Promise.all([
      request(server).delete(`/api/workspaces/delp/projects/${p3Res.body.key}`).set('Cookie', owner.cookie),
      request(server).delete(`/api/workspaces/delp/projects/${p3Res.body.key}`).set('Cookie', admin.cookie),
    ]);
    expect([d1.status, d2.status].sort()).toEqual([204, 404]);
  });
});
