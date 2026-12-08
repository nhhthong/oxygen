import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {CompleteCycleResponse, Cycle, CycleList, Task, TaskList} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-76 cycles lifecycle, task assignment, and rollover', () => {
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
    await prisma.taskDependency.deleteMany();
    await prisma.taskWatcher.deleteMany();
    await prisma.taskAttachment.deleteMany();
    await prisma.taskActivity.deleteMany();
    await prisma.taskComment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.cycle.deleteMany();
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

  it('supports cycle CRUD, task assignment, cross-project rejection, ?cycle filter, and atomic rollover', async () => {
    const owner = await signup('Owner', 'cycle-owner@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'CycleWs', slug: 'cyclews'})
      .expect(201);

    const projA = await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Oxygen', key: 'OXY'})
      .expect(201);
    const projectAId = projA.body.id as string;

    const projB = await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Other', key: 'OTH'})
      .expect(201);
    const projectBId = projB.body.id as string;

    // Invalid date range rejected
    await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects/OXY/cycles')
      .set('Cookie', owner.cookie)
      .send({
        name: 'Bad Sprint',
        startDate: '2026-05-15T00:00:00.000Z',
        endDate: '2026-05-01T00:00:00.000Z',
      })
      .expect(400);

    // Create two cycles in OXY and one in OTH
    const s1Res = await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects/OXY/cycles')
      .set('Cookie', owner.cookie)
      .send({
        name: 'Sprint 1',
        description: 'First sprint',
        startDate: '2026-05-01T00:00:00.000Z',
        endDate: '2026-05-14T00:00:00.000Z',
        status: 'active',
      })
      .expect(201);
    const sprint1 = Cycle.parse(s1Res.body);
    expect(sprint1.projectKey).toBe('OXY');
    expect(sprint1.status).toBe('active');
    expect(sprint1.taskCount).toBe(0);

    const s2Res = await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects/OXY/cycles')
      .set('Cookie', owner.cookie)
      .send({
        name: 'Sprint 2',
        startDate: '2026-05-15T00:00:00.000Z',
        endDate: '2026-05-28T00:00:00.000Z',
      })
      .expect(201);
    const sprint2 = Cycle.parse(s2Res.body);
    expect(sprint2.status).toBe('upcoming');

    const othCycleRes = await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/projects/OTH/cycles')
      .set('Cookie', owner.cookie)
      .send({
        name: 'Other Sprint',
        startDate: '2026-05-01T00:00:00.000Z',
        endDate: '2026-05-14T00:00:00.000Z',
      })
      .expect(201);
    const othCycle = Cycle.parse(othCycleRes.body);

    // Update cycle + NUL byte 404 + invalid date update
    const updatedS1 = Cycle.parse(
      (
        await request(app.getHttpServer())
          .patch(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint1.id}`)
          .set('Cookie', owner.cookie)
          .send({name: 'Sprint 1 Updated'})
          .expect(200)
      ).body,
    );
    expect(updatedS1.name).toBe('Sprint 1 Updated');

    await request(app.getHttpServer())
      .patch(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint1.id}`)
      .set('Cookie', owner.cookie)
      .send({endDate: '2026-04-01T00:00:00.000Z'})
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/workspaces/cyclews/projects/OXY/cycles/${encodeURIComponent('bad\0id')}`)
      .set('Cookie', owner.cookie)
      .send({name: 'Nope'})
      .expect(404)
      .expect({code: 'cycle_not_found'});

    // Cross-project cycle assignment rejected on create & update
    await request(app.getHttpServer())
      .post('/api/workspaces/cyclews/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: projectAId, title: 'Cross cycle', cycleId: othCycle.id})
      .expect(400)
      .expect({code: 'invalid_cycle'});

    // Create 3 tasks in OXY: 2 in sprint1 (1 done, 1 open), 1 unassigned
    const tDone = Task.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/cyclews/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projectAId, title: 'Done task', estimate: 3, cycleId: sprint1.id})
          .expect(201)
      ).body,
    );
    expect(tDone.cycleId).toBe(sprint1.id);

    await request(app.getHttpServer())
      .patch(`/api/workspaces/cyclews/tasks/${tDone.key}`)
      .set('Cookie', owner.cookie)
      .send({statusId: 'done'})
      .expect(200);

    const tOpen = Task.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/cyclews/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projectAId, title: 'Open task', estimate: 5, cycleId: sprint1.id})
          .expect(201)
      ).body,
    );

    const tBacklog = Task.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/cyclews/tasks')
          .set('Cookie', owner.cookie)
          .send({projectId: projectAId, title: 'Backlog task', estimate: 2})
          .expect(201)
      ).body,
    );
    expect(tBacklog.cycleId).toBeNull();

    // Cross-project cycle update rejected
    await request(app.getHttpServer())
      .patch(`/api/workspaces/cyclews/tasks/${tBacklog.key}`)
      .set('Cookie', owner.cookie)
      .send({cycleId: othCycle.id})
      .expect(400)
      .expect({code: 'invalid_cycle'});

    // Filter tasks by ?cycle=
    const filtered = TaskList.parse(
      (
        await request(app.getHttpServer())
          .get(`/api/workspaces/cyclews/tasks?project=OXY&cycle=${sprint1.id}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(filtered.tasks.map((t) => t.key).sort()).toEqual([tDone.key, tOpen.key].sort());

    // List cycles shows aggregated stats
    const listBefore = CycleList.parse(
      (
        await request(app.getHttpServer())
          .get('/api/workspaces/cyclews/projects/OXY/cycles')
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    const s1Before = listBefore.cycles.find((c) => c.id === sprint1.id)!;
    expect(s1Before.taskCount).toBe(2);
    expect(s1Before.doneTaskCount).toBe(1);
    expect(s1Before.totalEstimate).toBe(8);
    expect(s1Before.doneEstimate).toBe(3);

    // Complete cycle rejects self-rollover and cross-project rollover
    await request(app.getHttpServer())
      .post(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint1.id}/complete`)
      .set('Cookie', owner.cookie)
      .send({rolloverCycleId: sprint1.id})
      .expect(400)
      .expect({code: 'invalid_cycle'});

    await request(app.getHttpServer())
      .post(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint1.id}/complete`)
      .set('Cookie', owner.cookie)
      .send({rolloverCycleId: othCycle.id})
      .expect(400)
      .expect({code: 'invalid_cycle'});

    // Complete sprint1 rolling over incomplete tasks to sprint2
    const completed = CompleteCycleResponse.parse(
      (
        await request(app.getHttpServer())
          .post(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint1.id}/complete`)
          .set('Cookie', owner.cookie)
          .send({rolloverCycleId: sprint2.id})
          .expect(200)
      ).body,
    );
    expect(completed.cycle.status).toBe('completed');
    expect(completed.rolledOverCount).toBe(1);
    expect(completed.cycle.taskCount).toBe(1);
    expect(completed.cycle.doneTaskCount).toBe(1);

    // Verify open task moved to sprint2 while done task stayed in sprint1
    const s2Tasks = TaskList.parse(
      (
        await request(app.getHttpServer())
          .get(`/api/workspaces/cyclews/tasks?project=OXY&cycle=${sprint2.id}`)
          .set('Cookie', owner.cookie)
          .expect(200)
      ).body,
    );
    expect(s2Tasks.tasks.map((t) => t.key)).toEqual([tOpen.key]);

    // Deleting sprint2 sets tOpen.cycleId to null
    await request(app.getHttpServer())
      .delete(`/api/workspaces/cyclews/projects/OXY/cycles/${sprint2.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);

    const tOpenDetail = await request(app.getHttpServer())
      .get(`/api/workspaces/cyclews/tasks/${tOpen.key}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(tOpenDetail.body.task.cycleId).toBeNull();

    // Ensure projectBId was unused only for creating othCycle; verify delete NUL-byte 404
    expect(projectBId).toBeTruthy();
    await request(app.getHttpServer())
      .delete(`/api/workspaces/cyclews/projects/OXY/cycles/${encodeURIComponent('bad\0id')}`)
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'cycle_not_found'});
  });

  it('enforces Guest 403 on writes and D-13 private-project 404', async () => {
    const owner = await signup('Owner', 'cycle-acl-owner@oxygen.dev');
    const member = await signup('Member', 'cycle-acl-member@oxygen.dev');
    const guest = await signup('Guest', 'cycle-acl-guest@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'AclWs', slug: 'aclws'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: member.id, role: 'member'},
        {workspaceId, userId: guest.id, role: 'guest'},
      ],
    });

    // Workspace-visible project
    await request(app.getHttpServer())
      .post('/api/workspaces/aclws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Public', key: 'PUB', visibility: 'workspace'})
      .expect(201);

    // Private project
    await request(app.getHttpServer())
      .post('/api/workspaces/aclws/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Secret', key: 'SEC', visibility: 'private'})
      .expect(201);

    const pubCycle = Cycle.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/aclws/projects/PUB/cycles')
          .set('Cookie', owner.cookie)
          .send({
            name: 'Pub Sprint',
            startDate: '2026-06-01T00:00:00.000Z',
            endDate: '2026-06-14T00:00:00.000Z',
          })
          .expect(201)
      ).body,
    );

    // Guest can read PUB cycles
    await request(app.getHttpServer())
      .get('/api/workspaces/aclws/projects/PUB/cycles')
      .set('Cookie', guest.cookie)
      .expect(200);

    // Guest gets 403 on POST, PATCH, DELETE, complete
    await request(app.getHttpServer())
      .post('/api/workspaces/aclws/projects/PUB/cycles')
      .set('Cookie', guest.cookie)
      .send({
        name: 'Guest Sprint',
        startDate: '2026-06-01T00:00:00.000Z',
        endDate: '2026-06-14T00:00:00.000Z',
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/workspaces/aclws/projects/PUB/cycles/${pubCycle.id}`)
      .set('Cookie', guest.cookie)
      .send({name: 'Guest Edit'})
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/workspaces/aclws/projects/PUB/cycles/${pubCycle.id}/complete`)
      .set('Cookie', guest.cookie)
      .send({})
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/workspaces/aclws/projects/PUB/cycles/${pubCycle.id}`)
      .set('Cookie', guest.cookie)
      .expect(403);

    // D-13: non-member Member gets 404 project_not_found on private SEC project
    const secCycle = Cycle.parse(
      (
        await request(app.getHttpServer())
          .post('/api/workspaces/aclws/projects/SEC/cycles')
          .set('Cookie', owner.cookie)
          .send({
            name: 'Secret Sprint',
            startDate: '2026-06-01T00:00:00.000Z',
            endDate: '2026-06-14T00:00:00.000Z',
          })
          .expect(201)
      ).body,
    );

    await request(app.getHttpServer())
      .get('/api/workspaces/aclws/projects/SEC/cycles')
      .set('Cookie', member.cookie)
      .expect(404)
      .expect({code: 'project_not_found'});

    await request(app.getHttpServer())
      .post('/api/workspaces/aclws/projects/SEC/cycles')
      .set('Cookie', member.cookie)
      .send({
        name: 'Sneaky',
        startDate: '2026-06-01T00:00:00.000Z',
        endDate: '2026-06-14T00:00:00.000Z',
      })
      .expect(404)
      .expect({code: 'project_not_found'});

    await request(app.getHttpServer())
      .post(`/api/workspaces/aclws/projects/SEC/cycles/${secCycle.id}/complete`)
      .set('Cookie', member.cookie)
      .send({})
      .expect(404)
      .expect({code: 'project_not_found'});

    // Add member to SEC project -> now accessible
    await request(app.getHttpServer())
      .post('/api/workspaces/aclws/projects/SEC/members')
      .set('Cookie', owner.cookie)
      .send({userId: member.id})
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/workspaces/aclws/projects/SEC/cycles')
      .set('Cookie', member.cookie)
      .expect(200);
  });
});
