import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {
  DEFAULT_TASK_STATUSES,
  ProjectDetail,
  ProjectList,
  ProjectMemberList,
  ProjectStatusListResponse,
  ProjectSummary,
  TaskStatus,
} from '@oxygen-pm/shared';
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

  it('T-59 creates, renames, recategorizes, and reorders project statuses with role checks and row locking', async () => {
    const owner = await signup('Owner', 'st-owner@oxygen.dev');
    const admin = await signup('Admin', 'st-admin@oxygen.dev');
    const member = await signup('Member', 'st-member@oxygen.dev');
    const guest = await signup('Guest', 'st-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'st-outsider@oxygen.dev');

    const server = app.getHttpServer();
    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'StWs', slug: 'stws'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'stws'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
        {workspaceId: ws.id, userId: guest.id, role: 'guest'},
      ],
    });
    const proj = (
      await request(server).post('/api/workspaces/stws/projects').set('Cookie', owner.cookie).send({name: 'Alpha', key: 'ALP'}).expect(201)
    ).body;
    const base = '/api/workspaces/stws/projects/ALP/statuses';

    // Member & Guest -> 403 forbidden; Outsider -> 404
    for (const cookie of [member.cookie, guest.cookie]) {
      await request(server).post(base).set('Cookie', cookie).send({name: 'QA', category: 'started'}).expect(403).expect({code: 'forbidden'});
      await request(server).patch(`${base}/todo`).set('Cookie', cookie).send({name: 'Up Next'}).expect(403).expect({code: 'forbidden'});
      await request(server)
        .put(`${base}/reorder`)
        .set('Cookie', cookie)
        .send({statusIds: DEFAULT_TASK_STATUSES.map((s) => s.id)})
        .expect(403)
        .expect({code: 'forbidden'});
    }
    await request(server).post(base).set('Cookie', outsider.cookie).send({name: 'QA', category: 'started'}).expect(404);

    // Owner creates status, duplicate slug gets -2, non-ASCII falls back to status
    const qa1 = TaskStatus.parse(
      (await request(server).post(base).set('Cookie', owner.cookie).send({name: 'QA Review', category: 'started'}).expect(201)).body,
    );
    expect(qa1).toEqual({id: 'qa-review', name: 'QA Review', category: 'started'});
    const qa2 = TaskStatus.parse(
      (await request(server).post(base).set('Cookie', admin.cookie).send({name: 'QA Review', category: 'started'}).expect(201)).body,
    );
    expect(qa2.id).toBe('qa-review-2');
    const nonAscii = TaskStatus.parse(
      (await request(server).post(base).set('Cookie', owner.cookie).send({name: '🚀✨', category: 'backlog'}).expect(201)).body,
    );
    expect(nonAscii.id).toBe('status');

    // Admin renames and recategorizes an existing status; task on that status reflects update
    const task = (await request(server).post('/api/workspaces/stws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'T1'}).expect(201))
      .body;
    expect(task.status.id).toBe('todo');
    const patched = TaskStatus.parse(
      (await request(server).patch(`${base}/todo`).set('Cookie', admin.cookie).send({name: 'Ready', category: 'started'}).expect(200)).body,
    );
    expect(patched).toEqual({id: 'todo', name: 'Ready', category: 'started'});
    const taskDetail = (await request(server).get(`/api/workspaces/stws/tasks/${task.key}`).set('Cookie', owner.cookie).expect(200)).body;
    expect(taskDetail.task.status).toEqual({id: 'todo', name: 'Ready', category: 'started'});

    // Concurrent creates serialize via Project FOR UPDATE and get distinct slugs & contiguous positions
    const [c1, c2] = await Promise.all([
      request(server).post(base).set('Cookie', owner.cookie).send({name: 'Stage', category: 'started'}),
      request(server).post(base).set('Cookie', admin.cookie).send({name: 'Stage', category: 'started'}),
    ]);
    expect([c1.status, c2.status]).toEqual([201, 201]);
    expect([c1.body.id, c2.body.id].sort()).toEqual(['stage', 'stage-2']);

    // Reorder validates exact permutation (duplicate, missing, unknown -> 400)
    const before = ProjectDetail.parse((await request(server).get('/api/workspaces/stws/projects/ALP').set('Cookie', owner.cookie).expect(200)).body)
      .statuses;
    const ids = before.map((s) => s.id);
    await request(server).put(`${base}/reorder`).set('Cookie', owner.cookie).send({statusIds: [ids[0], ids[0]]}).expect(400).expect({code: 'invalid_request'});
    await request(server).put(`${base}/reorder`).set('Cookie', owner.cookie).send({statusIds: ids.slice(1)}).expect(400).expect({code: 'invalid_request'});
    await request(server)
      .put(`${base}/reorder`)
      .set('Cookie', owner.cookie)
      .send({statusIds: [...ids.slice(1), 'unknown']})
      .expect(400)
      .expect({code: 'invalid_request'});

    // Valid reorder updates positions 0..N-1
    const reversed = [...ids].reverse();
    const reordered = ProjectStatusListResponse.parse(
      (await request(server).put(`${base}/reorder`).set('Cookie', owner.cookie).send({statusIds: reversed}).expect(200)).body,
    );
    expect(reordered.statuses.map((s) => s.id)).toEqual(reversed);
    const dbRows = await prisma.taskStatus.findMany({where: {projectId: proj.id}, orderBy: {position: 'asc'}});
    expect(dbRows.map((r) => r.slug)).toEqual(reversed);
    expect(dbRows.map((r) => r.position)).toEqual(reversed.map((_, i) => i));

    // Missing project, missing status, and null-byte params -> 404
    await request(server).post('/api/workspaces/stws/projects/NOPE/statuses').set('Cookie', owner.cookie).send({name: 'X', category: 'done'}).expect(404);
    await request(server).patch(`${base}/nope`).set('Cookie', owner.cookie).send({name: 'X'}).expect(404).expect({code: 'status_not_found'});
    await request(server).patch(`${base}/todo%00`).set('Cookie', owner.cookie).send({name: 'X'}).expect(404).expect({code: 'status_not_found'});
    await request(server).put('/api/workspaces/stws/projects/ALP%00/statuses/reorder').set('Cookie', owner.cookie).send({statusIds: reversed}).expect(404);
  });

  it('T-60 deletes project statuses, reassigns tasks atomically, and enforces last_status and status_in_use', async () => {
    const owner = await signup('Owner', 'dst-owner@oxygen.dev');
    const admin = await signup('Admin', 'dst-admin@oxygen.dev');
    const member = await signup('Member', 'dst-member@oxygen.dev');
    const guest = await signup('Guest', 'dst-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'dst-outsider@oxygen.dev');

    const server = app.getHttpServer();
    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'DstWs', slug: 'dstws'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'dstws'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
        {workspaceId: ws.id, userId: guest.id, role: 'guest'},
      ],
    });
    const proj = (
      await request(server).post('/api/workspaces/dstws/projects').set('Cookie', owner.cookie).send({name: 'Alpha', key: 'ALP'}).expect(201)
    ).body;
    const otherProj = (
      await request(server).post('/api/workspaces/dstws/projects').set('Cookie', owner.cookie).send({name: 'Beta', key: 'BET'}).expect(201)
    ).body;
    const otherOnly = TaskStatus.parse(
      (
        await request(server)
          .post('/api/workspaces/dstws/projects/BET/statuses')
          .set('Cookie', owner.cookie)
          .send({name: 'Beta Only', category: 'started'})
          .expect(201)
      ).body,
    );
    expect(otherProj.key).toBe('BET');

    const base = '/api/workspaces/dstws/projects/ALP/statuses';

    // Role checks & 404s
    for (const cookie of [member.cookie, guest.cookie]) {
      await request(server).delete(`${base}/canceled`).set('Cookie', cookie).expect(403).expect({code: 'forbidden'});
    }
    await request(server).delete(`${base}/canceled`).set('Cookie', outsider.cookie).expect(404);
    await request(server).delete('/api/workspaces/dstws/projects/NOPE/statuses/canceled').set('Cookie', owner.cookie).expect(404);
    await request(server).delete(`${base}/nope`).set('Cookie', owner.cookie).expect(404).expect({code: 'status_not_found'});
    await request(server).delete(`${base}/canceled%00`).set('Cookie', owner.cookie).expect(404).expect({code: 'status_not_found'});

    // Delete unused status directly -> 200 with contiguous positions 0..N-1
    const afterUnused = ProjectStatusListResponse.parse(
      (await request(server).delete(`${base}/canceled`).set('Cookie', admin.cookie).expect(200)).body,
    );
    expect(afterUnused.statuses.map((s) => s.id)).toEqual(['backlog', 'todo', 'in_progress', 'in_review', 'done']);
    const dbAfterUnused = await prisma.taskStatus.findMany({where: {projectId: proj.id}, orderBy: {position: 'asc'}});
    expect(dbAfterUnused.map((r) => r.position)).toEqual([0, 1, 2, 3, 4]);

    // Create two tasks in default 'todo' status
    const t1 = (await request(server).post('/api/workspaces/dstws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'T1'}).expect(201)).body;
    const t2 = (await request(server).post('/api/workspaces/dstws/tasks').set('Cookie', owner.cookie).send({projectId: proj.id, title: 'T2'}).expect(201)).body;
    expect([t1.status.id, t2.status.id]).toEqual(['todo', 'todo']);

    // Deleting in-use status without replacement -> 409 status_in_use
    await request(server).delete(`${base}/todo`).set('Cookie', owner.cookie).expect(409).expect({code: 'status_in_use'});

    // Invalid, self, or cross-project replacementStatusId -> 400 invalid_status
    await request(server).delete(`${base}/todo?replacementStatusId=todo`).set('Cookie', owner.cookie).expect(400).expect({code: 'invalid_status'});
    await request(server).delete(`${base}/todo?replacementStatusId=nope`).set('Cookie', owner.cookie).expect(400).expect({code: 'invalid_status'});
    await request(server)
      .delete(`${base}/todo?replacementStatusId=${otherOnly.id}`)
      .set('Cookie', owner.cookie)
      .expect(400)
      .expect({code: 'invalid_status'});

    // Deleting in-use status with valid same-project replacementStatusId reassigns tasks atomically
    const afterReassign = ProjectStatusListResponse.parse(
      (await request(server).delete(`${base}/todo?replacementStatusId=in_progress`).set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(afterReassign.statuses.map((s) => s.id)).toEqual(['backlog', 'in_progress', 'in_review', 'done']);
    for (const key of [t1.key, t2.key]) {
      const detail = (await request(server).get(`/api/workspaces/dstws/tasks/${key}`).set('Cookie', owner.cookie).expect(200)).body;
      expect(detail.task.status.id).toBe('in_progress');
    }

    // Delete remaining statuses down to 1, then deleting the last status -> 409 last_status
    await request(server).delete(`${base}/backlog`).set('Cookie', owner.cookie).expect(200);
    await request(server).delete(`${base}/in_review`).set('Cookie', owner.cookie).expect(200);
    await request(server).delete(`${base}/done`).set('Cookie', owner.cookie).expect(200);
    await request(server).delete(`${base}/in_progress`).set('Cookie', owner.cookie).expect(409).expect({code: 'last_status'});

    const finalRows = await prisma.taskStatus.findMany({where: {projectId: proj.id}, orderBy: {position: 'asc'}});
    expect(finalRows.map((r) => [r.slug, r.position])).toEqual([['in_progress', 0]]);
  });

  it('T-72 enforces D-13 private-project visibility, auto-membership, ProjectMember CRUD, and 404 isolation', async () => {
    const server = app.getHttpServer();
    const owner = await signup('Owner', 'privp-owner@oxygen.dev');
    const admin = await signup('Admin', 'privp-admin@oxygen.dev');
    const member = await signup('Member', 'privp-member@oxygen.dev');
    const guest = await signup('Guest', 'privp-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'privp-outsider@oxygen.dev');

    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'Priv WS', slug: 'privws'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'privws'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
        {workspaceId: ws.id, userId: guest.id, role: 'guest'},
      ],
    });

    // Member creates a private project -> auto-added as ProjectMember; Owner has implicit override (D-13)
    const created = ProjectSummary.parse(
      (
        await request(server)
          .post('/api/workspaces/privws/projects')
          .set('Cookie', member.cookie)
          .send({name: 'Skunkworks', key: 'SKW', visibility: 'private'})
          .expect(201)
      ).body,
    );
    expect(created.visibility).toBe('private');
    expect(created.memberIds).toEqual([member.id]);

    // Owner (not in ProjectMember) can list, view, get home, list/add/remove members, and patch SKW (D-13)
    const ownerList = ProjectList.parse(
      (await request(server).get('/api/workspaces/privws/projects').set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(ownerList.projects.map((p) => p.key)).toContain('SKW');
    const ownerHome = (await request(server).get('/api/workspaces/privws').set('Cookie', owner.cookie).expect(200)).body;
    expect(ownerHome.projects.map((p: {key: string}) => p.key)).toContain('SKW');
    await request(server).get('/api/workspaces/privws/projects/SKW').set('Cookie', owner.cookie).expect(200);
    const ownerMembers = ProjectMemberList.parse(
      (await request(server).get('/api/workspaces/privws/projects/SKW/members').set('Cookie', owner.cookie).expect(200)).body,
    );
    expect(ownerMembers.members.map((m) => m.userId)).toEqual([member.id]);

    // Non-member Admin & Guest get 404 everywhere on SKW (D-13: Admin has NO implicit override)
    for (const user of [admin, guest]) {
      const list = ProjectList.parse(
        (await request(server).get('/api/workspaces/privws/projects').set('Cookie', user.cookie).expect(200)).body,
      );
      expect(list.projects.map((p) => p.key)).not.toContain('SKW');
      const home = (await request(server).get('/api/workspaces/privws').set('Cookie', user.cookie).expect(200)).body;
      expect(home.projects.map((p: {key: string}) => p.key)).not.toContain('SKW');
      await request(server).get('/api/workspaces/privws/projects/SKW').set('Cookie', user.cookie).expect(404).expect({code: 'project_not_found'});
      await request(server).get('/api/workspaces/privws/projects/SKW/members').set('Cookie', user.cookie).expect(404).expect({code: 'project_not_found'});
    }
    // Non-member Admin gets 404 (not 403/400) on mutating SKW, its statuses, and its members
    await request(server).patch('/api/workspaces/privws/projects/SKW').set('Cookie', admin.cookie).send({name: 'No', leadId: outsider.id}).expect(404).expect({code: 'project_not_found'});
    await request(server).delete('/api/workspaces/privws/projects/SKW').set('Cookie', admin.cookie).expect(404).expect({code: 'project_not_found'});
    await request(server).post('/api/workspaces/privws/projects/SKW/statuses').set('Cookie', admin.cookie).send({name: 'QA', category: 'started'}).expect(404).expect({code: 'project_not_found'});
    await request(server).post('/api/workspaces/privws/projects/SKW/members').set('Cookie', admin.cookie).send({userId: admin.id}).expect(404).expect({code: 'project_not_found'});
    await request(server).delete(`/api/workspaces/privws/projects/SKW/members/${member.id}`).set('Cookie', admin.cookie).expect(404).expect({code: 'project_not_found'});

    // Member (project member) can GET members, gets 403 on POST/DELETE members
    await request(server).get('/api/workspaces/privws/projects/SKW/members').set('Cookie', member.cookie).expect(200);
    await request(server).post('/api/workspaces/privws/projects/SKW/members').set('Cookie', member.cookie).send({userId: guest.id}).expect(403).expect({code: 'forbidden'});
    await request(server).delete(`/api/workspaces/privws/projects/SKW/members/${member.id}`).set('Cookie', member.cookie).expect(403).expect({code: 'forbidden'});

    // Owner cannot add non-workspace user -> 400 invalid_member; NUL-byte userId on delete -> 404 member_not_found
    await request(server).post('/api/workspaces/privws/projects/SKW/members').set('Cookie', owner.cookie).send({userId: outsider.id}).expect(400).expect({code: 'invalid_member'});
    await request(server).delete('/api/workspaces/privws/projects/SKW/members/bad%00id').set('Cookie', owner.cookie).expect(404).expect({code: 'member_not_found'});

    // Owner adds Admin to SKW -> Admin can now view, add Guest, and remove Member
    const afterAddAdmin = ProjectMemberList.parse(
      (await request(server).post('/api/workspaces/privws/projects/SKW/members').set('Cookie', owner.cookie).send({userId: admin.id}).expect(201)).body,
    );
    expect(afterAddAdmin.members.map((m) => m.userId).sort()).toEqual([admin.id, member.id].sort());

    await request(server).get('/api/workspaces/privws/projects/SKW').set('Cookie', admin.cookie).expect(200);
    await request(server).post('/api/workspaces/privws/projects/SKW/members').set('Cookie', admin.cookie).send({userId: guest.id}).expect(201);
    await request(server).get('/api/workspaces/privws/projects/SKW').set('Cookie', guest.cookie).expect(200);

    await request(server).delete(`/api/workspaces/privws/projects/SKW/members/${guest.id}`).set('Cookie', admin.cookie).expect(204);
    await request(server).get('/api/workspaces/privws/projects/SKW').set('Cookie', guest.cookie).expect(404).expect({code: 'project_not_found'});

    // Switching a workspace project (GS, created by Owner) to private as Admin auto-adds Admin & lead so Admin isn't locked out
    const switched = ProjectSummary.parse(
      (await request(server).patch('/api/workspaces/privws/projects/GS').set('Cookie', admin.cookie).send({visibility: 'private'}).expect(200)).body,
    );
    expect(switched.visibility).toBe('private');
    expect(switched.memberIds).toContain(admin.id);
    expect(switched.memberIds).toContain(owner.id);
    await request(server).get('/api/workspaces/privws/projects/GS').set('Cookie', admin.cookie).expect(200);
    await request(server).get('/api/workspaces/privws/projects/GS').set('Cookie', member.cookie).expect(404).expect({code: 'project_not_found'});
  });
});
