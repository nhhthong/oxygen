import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {DashboardSummary} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-38 workspace dashboard aggregations', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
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
    await app.init();
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('computes stats, byStatus, projects, workload, activity across ranges and enforces 404 for non-members', async () => {
    const owner = await signup('Owner', 'dash-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'dash-outsider@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'DashWs', slug: 'dashws'})
      .expect(201);

    const projRes = await request(app.getHttpServer())
      .post('/api/workspaces/dashws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Alpha', key: 'ALP'})
      .expect(201);
    const projectId = projRes.body.id as string;

    // 1 assigned overdue open task, 1 unassigned open task, 1 done task
    const t1 = await request(app.getHttpServer())
      .post('/api/workspaces/dashws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Overdue task', assigneeId: owner.id})
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/dashws/tasks/${t1.body.key}`)
      .set('Cookie', owner.cookie)
      .send({dueDate: '2020-01-01'})
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/workspaces/dashws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Unassigned open'})
      .expect(201);

    const t3 = await request(app.getHttpServer())
      .post('/api/workspaces/dashws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Done task'})
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/dashws/tasks/${t3.body.key}`)
      .set('Cookie', owner.cookie)
      .send({statusId: 'done'})
      .expect(200);

    const dashRes = await request(app.getHttpServer())
      .get('/api/workspaces/dashws/dashboard?range=30')
      .set('Cookie', owner.cookie)
      .expect(200);
    const summary = DashboardSummary.parse(dashRes.body);
    expect(summary.range).toBe('30');
    expect(summary.stats).toEqual({open: 2, overdue: 1, doneInRange: 1, activeProjects: 2});
    expect(summary.byStatus).toEqual([
      {category: 'backlog', count: 0},
      {category: 'unstarted', count: 2},
      {category: 'started', count: 0},
      {category: 'done', count: 1},
      {category: 'canceled', count: 0},
    ]);
    expect(summary.projects).toEqual([
      {key: 'ALP', name: 'Alpha', progress: 33},
      {key: 'GS', name: 'Getting started', progress: 0},
    ]);
    expect(summary.workload).toEqual([
      {userId: owner.id, name: 'Owner', open: 1},
      {userId: null, name: null, open: 1},
    ]);
    expect(summary.activity.length).toBeGreaterThanOrEqual(4);

    // Default range=7 and range=90
    const d7 = await request(app.getHttpServer()).get('/api/workspaces/dashws/dashboard').set('Cookie', owner.cookie).expect(200);
    expect(DashboardSummary.parse(d7.body).range).toBe('7');
    const d90 = await request(app.getHttpServer())
      .get('/api/workspaces/dashws/dashboard?range=90')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(DashboardSummary.parse(d90.body).range).toBe('90');

    // Empty workspace
    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'EmptyWs', slug: 'emptyws'})
      .expect(201);
    const emptyRes = await request(app.getHttpServer())
      .get('/api/workspaces/emptyws/dashboard')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(DashboardSummary.parse(emptyRes.body).stats).toEqual({open: 0, overdue: 0, doneInRange: 0, activeProjects: 1});

    // Invalid range -> 400
    await request(app.getHttpServer())
      .get('/api/workspaces/dashws/dashboard?range=14')
      .set('Cookie', owner.cookie)
      .expect(400);

    // Non-member -> 404
    await request(app.getHttpServer())
      .get('/api/workspaces/dashws/dashboard')
      .set('Cookie', outsider.cookie)
      .expect(404);
  });

  it('T-73 filters private projects out of Dashboard stats, byStatus, projects, workload, and activity for non-members (D-13)', async () => {
    const owner = await signup('DashOwner', 'dash-priv-owner@oxygen.dev');
    const admin = await signup('DashAdmin', 'dash-priv-admin@oxygen.dev');
    const member = await signup('DashMember', 'dash-priv-member@oxygen.dev');
    const invited = await signup('DashInvited', 'dash-priv-invited@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'PrivDash', slug: 'privdash'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: admin.id, role: 'admin'},
        {workspaceId, userId: member.id, role: 'member'},
        {workspaceId, userId: invited.id, role: 'member'},
      ],
    });

    // Public project + 1 task
    const pubProj = await request(app.getHttpServer())
      .post('/api/workspaces/privdash/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Public', key: 'PUB', visibility: 'workspace'})
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/workspaces/privdash/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: pubProj.body.id, title: 'Public task', assigneeId: member.id})
      .expect(201);

    // Private project + 1 overdue assigned task; grant access only to `invited`
    const privProj = await request(app.getHttpServer())
      .post('/api/workspaces/privdash/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Secret', key: 'SEC', visibility: 'private'})
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/workspaces/privdash/projects/SEC/members')
      .set('Cookie', owner.cookie)
      .send({userId: invited.id})
      .expect(201);
    const secretTask = await request(app.getHttpServer())
      .post('/api/workspaces/privdash/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: privProj.body.id, title: 'Secret task', assigneeId: owner.id})
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/privdash/tasks/${secretTask.body.key}`)
      .set('Cookie', owner.cookie)
      .send({dueDate: '2020-01-01'})
      .expect(200);

    // Owner and explicit ProjectMember see both public + private projects & tasks
    for (const user of [owner, invited]) {
      const res = await request(app.getHttpServer())
        .get('/api/workspaces/privdash/dashboard?range=30')
        .set('Cookie', user.cookie)
        .expect(200);
      const summary = DashboardSummary.parse(res.body);
      expect(summary.stats).toEqual({open: 2, overdue: 1, doneInRange: 0, activeProjects: 3});
      expect(summary.projects.map((p) => p.key)).toEqual(['GS', 'PUB', 'SEC']);
      expect(summary.workload.some((w) => w.userId === owner.id && w.open === 1)).toBe(true);
      expect(summary.activity.some((a) => a.taskKey === secretTask.body.key)).toBe(true);
    }

    // Non-member Admin and non-member Member do NOT see SEC anywhere in Dashboard
    for (const user of [admin, member]) {
      const res = await request(app.getHttpServer())
        .get('/api/workspaces/privdash/dashboard?range=30')
        .set('Cookie', user.cookie)
        .expect(200);
      const summary = DashboardSummary.parse(res.body);
      expect(summary.stats).toEqual({open: 1, overdue: 0, doneInRange: 0, activeProjects: 2});
      expect(summary.byStatus.find((s) => s.category === 'unstarted')?.count).toBe(1);
      expect(summary.projects.map((p) => p.key)).toEqual(['GS', 'PUB']);
      expect(summary.workload).toEqual([{userId: member.id, name: 'DashMember', open: 1}]);
      expect(summary.activity.some((a) => a.taskKey === secretTask.body.key)).toBe(false);
    }
  });
});
