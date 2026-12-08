import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {
  AcceptInviteResponse,
  InviteList,
  InviteMembersResponse,
  InvitePreviewResponse,
  LabelList,
  MemberList,
  SavedView,
  SavedViewList,
  Session,
  Workspace,
  WorkspaceHome,
  WorkspaceLabel,
} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {MailService} from '../src/mail/mail.service';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-35 workspaces, members, invites, and membership guard', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mail: MailService;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    const cookie = res.headers['set-cookie']!;
    const session = Session.parse(res.body);
    return {id: session.user.id, cookie};
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    mail = app.get(MailService);
    await app.init();
  });

  async function cleanup() {
    await prisma.savedView.deleteMany();
    await prisma.workspaceLabel.deleteMany();
    await prisma.workspaceInvite.deleteMany();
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

  beforeEach(cleanup);
  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('creates workspace with sample GS project, populates session, and rejects duplicate slug', async () => {
    const owner = await signup('Owner', 'owner@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Acme Corp', slug: 'acme'})
      .expect(201);
    expect(Workspace.parse(wsRes.body).slug).toBe('acme');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Acme 2', slug: 'acme'})
      .expect(409)
      .expect({code: 'slug_taken'});

    const homeRes = await request(app.getHttpServer())
      .get('/api/workspaces/acme')
      .set('Cookie', owner.cookie)
      .expect(200);
    const home = WorkspaceHome.parse(homeRes.body);
    expect(home.projects).toHaveLength(1);
    expect(home.projects[0]?.key).toBe('GS');
    expect(home.projects[0]?.memberIds).toEqual([owner.id]);

    const sessRes = await request(app.getHttpServer())
      .get('/api/auth/session')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(Session.parse(sessRes.body).workspaces).toEqual([{slug: 'acme', name: 'Acme Corp', role: 'owner'}]);
  });

  it('returns 404 for non-members on all workspace routes and enforces D-7 role rules', async () => {
    const owner = await signup('Owner', 'owner2@oxygen.dev');
    const admin = await signup('Admin', 'admin@oxygen.dev');
    const member = await signup('Member', 'member@oxygen.dev');
    const outsider = await signup('Outsider', 'outsider@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Beta', slug: 'beta'})
      .expect(201);
    const wsId = wsRes.body.id as string;

    // Add admin & member directly in DB to test role transitions
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: wsId, userId: admin.id, role: 'admin'},
        {workspaceId: wsId, userId: member.id, role: 'member'},
      ],
    });

    // Non-member gets 404 everywhere (not 403)
    await request(app.getHttpServer()).get('/api/workspaces/beta').set('Cookie', outsider.cookie).expect(404);
    await request(app.getHttpServer()).get('/api/workspaces/beta/members').set('Cookie', outsider.cookie).expect(404);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${member.id}`)
      .set('Cookie', outsider.cookie)
      .send({role: 'admin'})
      .expect(404);
    await request(app.getHttpServer()).get('/api/workspaces/beta/invites').set('Cookie', outsider.cookie).expect(404);

    // Member cannot manage members or invites (403)
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${admin.id}`)
      .set('Cookie', member.cookie)
      .send({role: 'member'})
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/workspaces/beta/invites')
      .set('Cookie', member.cookie)
      .send({emails: ['x@oxygen.dev']})
      .expect(403);

    // Admin cannot promote self/others to owner or demote owner (403)
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${member.id}`)
      .set('Cookie', admin.cookie)
      .send({role: 'owner'})
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${owner.id}`)
      .set('Cookie', admin.cookie)
      .send({role: 'member'})
      .expect(403);

    // Last owner cannot be demoted or leave (409 last_owner)
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${owner.id}`)
      .set('Cookie', owner.cookie)
      .send({role: 'admin'})
      .expect(409)
      .expect({code: 'last_owner'});
    await request(app.getHttpServer())
      .delete(`/api/workspaces/beta/members/${owner.id}`)
      .set('Cookie', owner.cookie)
      .expect(409)
      .expect({code: 'last_owner'});

    // Owner promotes admin to owner, then demotes self
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${admin.id}`)
      .set('Cookie', owner.cookie)
      .send({role: 'owner'})
      .expect(204);
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${owner.id}`)
      .set('Cookie', owner.cookie)
      .send({role: 'admin'})
      .expect(204);

    // Member can leave workspace
    await request(app.getHttpServer())
      .delete(`/api/workspaces/beta/members/${member.id}`)
      .set('Cookie', member.cookie)
      .expect(204);

    const listRes = await request(app.getHttpServer())
      .get('/api/workspaces/beta/members')
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(MemberList.parse(listRes.body).members.map((m) => m.id)).toEqual([owner.id, admin.id]);

    // Invites
    const invRes = await request(app.getHttpServer())
      .post('/api/workspaces/beta/invites')
      .set('Cookie', admin.cookie)
      .send({emails: ['NewUser@Oxygen.dev', 'second@oxygen.dev']})
      .expect(201);
    expect(InviteMembersResponse.parse(invRes.body)).toEqual({invited: 2});

    const invListRes = await request(app.getHttpServer())
      .get('/api/workspaces/beta/invites')
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(InviteList.parse(invListRes.body).invites).toEqual([
      {email: 'newuser@oxygen.dev'},
      {email: 'second@oxygen.dev'},
    ]);

    // Concurrent last_owner demotion: owner & admin are both owners right now;
    // when both demote themselves concurrently, exactly one succeeds (204) and one fails (409 last_owner).
    await request(app.getHttpServer())
      .patch(`/api/workspaces/beta/members/${owner.id}`)
      .set('Cookie', admin.cookie)
      .send({role: 'owner'})
      .expect(204);
    const [r1, r2] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/workspaces/beta/members/${owner.id}`)
        .set('Cookie', owner.cookie)
        .send({role: 'admin'}),
      request(app.getHttpServer())
        .patch(`/api/workspaces/beta/members/${admin.id}`)
        .set('Cookie', admin.cookie)
        .send({role: 'admin'}),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([204, 409]);
  });

  it('T-56 unassigns tasks in the workspace when a member is removed or leaves, without touching other workspaces', async () => {
    const owner = await signup('Owner', 'unassign-owner@oxygen.dev');
    const removed = await signup('Removed', 'unassign-removed@oxygen.dev');
    const leaver = await signup('Leaver', 'unassign-leaver@oxygen.dev');

    const ws1 = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Ws One', slug: 'ws-one'})
      .expect(201);
    const ws2 = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Ws Two', slug: 'ws-two'})
      .expect(201);

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws1.body.id, userId: removed.id, role: 'member'},
        {workspaceId: ws1.body.id, userId: leaver.id, role: 'member'},
        {workspaceId: ws2.body.id, userId: removed.id, role: 'member'},
      ],
    });

    const home1 = await request(app.getHttpServer()).get('/api/workspaces/ws-one').set('Cookie', owner.cookie).expect(200);
    const home2 = await request(app.getHttpServer()).get('/api/workspaces/ws-two').set('Cookie', owner.cookie).expect(200);
    const proj1 = home1.body.projects[0].id as string;
    const proj2 = home2.body.projects[0].id as string;

    const t1 = await request(app.getHttpServer())
      .post('/api/workspaces/ws-one/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: proj1, title: 'Assigned to removed', assigneeId: removed.id})
      .expect(201);
    const t2 = await request(app.getHttpServer())
      .post('/api/workspaces/ws-one/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: proj1, title: 'Assigned to leaver', assigneeId: leaver.id})
      .expect(201);
    const tOther = await request(app.getHttpServer())
      .post('/api/workspaces/ws-two/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: proj2, title: 'Other workspace task', assigneeId: removed.id})
      .expect(201);

    // Owner removes `removed` from ws-one
    await request(app.getHttpServer())
      .delete(`/api/workspaces/ws-one/members/${removed.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);

    // `leaver` leaves ws-one
    await request(app.getHttpServer())
      .delete(`/api/workspaces/ws-one/members/${leaver.id}`)
      .set('Cookie', leaver.cookie)
      .expect(204);

    const d1 = await request(app.getHttpServer()).get(`/api/workspaces/ws-one/tasks/${t1.body.key}`).set('Cookie', owner.cookie).expect(200);
    const d2 = await request(app.getHttpServer()).get(`/api/workspaces/ws-one/tasks/${t2.body.key}`).set('Cookie', owner.cookie).expect(200);
    const dOther = await request(app.getHttpServer()).get(`/api/workspaces/ws-two/tasks/${tOther.body.key}`).set('Cookie', owner.cookie).expect(200);

    expect(d1.body.task.assigneeId).toBeNull();
    expect(d2.body.task.assigneeId).toBeNull();
    expect(dOther.body.task.assigneeId).toBe(removed.id);
  });

  it('T-65 sends hashed expiring invite tokens via MailService, previews, rotates on re-invite, and accepts atomically', async () => {
    const owner = await signup('Owner', 'inv-owner@oxygen.dev');
    const invitee = await signup('Invitee', 'invitee@oxygen.dev');
    const other = await signup('Other', 'other@oxygen.dev');
    const sendSpy = vi.spyOn(mail, 'send').mockResolvedValue();

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Gamma Labs', slug: 'gamma'})
      .expect(201);
    const wsId = wsRes.body.id as string;

    await request(app.getHttpServer())
      .post('/api/workspaces/gamma/invites')
      .set('Cookie', owner.cookie)
      .send({emails: ['Invitee@Oxygen.dev']})
      .expect(201);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    const firstMail = sendSpy.mock.calls[0]?.[0];
    expect(firstMail?.to).toBe('invitee@oxygen.dev');
    const token1 = firstMail?.text.match(/\/invite\/([A-Za-z0-9_-]+)/)?.[1];
    expect(token1).toBeTruthy();

    const stored = await prisma.workspaceInvite.findUniqueOrThrow({
      where: {workspaceId_email: {workspaceId: wsId, email: 'invitee@oxygen.dev'}},
    });
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.tokenHash).not.toBe(token1);
    expect(stored.invitedById).toBe(owner.id);
    expect(stored.expiresAt!.getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);

    // Public preview works without auth, rejects unknown & null-byte with 404
    const preview1 = await request(app.getHttpServer()).get(`/api/invites/${token1}`).expect(200);
    expect(InvitePreviewResponse.parse(preview1.body)).toMatchObject({
      workspaceName: 'Gamma Labs',
      workspaceSlug: 'gamma',
      email: 'invitee@oxygen.dev',
    });
    await request(app.getHttpServer()).get('/api/invites/unknown-token').expect(404).expect({code: 'invite_not_found'});
    await request(app.getHttpServer()).get('/api/invites/bad%00token').expect(404).expect({code: 'invite_not_found'});

    // Re-inviting rotates token (old token returns 404, new token works)
    await request(app.getHttpServer())
      .post('/api/workspaces/gamma/invites')
      .set('Cookie', owner.cookie)
      .send({emails: ['invitee@oxygen.dev']})
      .expect(201);
    const token2 = sendSpy.mock.calls[1]?.[0]?.text.match(/\/invite\/([A-Za-z0-9_-]+)/)?.[1];
    expect(token2).toBeTruthy();
    expect(token2).not.toBe(token1);
    await request(app.getHttpServer()).get(`/api/invites/${token1}`).expect(404).expect({code: 'invite_not_found'});
    await request(app.getHttpServer()).get(`/api/invites/${token2}`).expect(200);

    // Expired invite returns 410 on preview and accept
    await prisma.workspaceInvite.update({
      where: {id: stored.id},
      data: {expiresAt: new Date(Date.now() - 1000)},
    });
    await request(app.getHttpServer()).get(`/api/invites/${token2}`).expect(410).expect({code: 'invite_expired'});
    await request(app.getHttpServer())
      .post(`/api/invites/${token2}/accept`)
      .set('Cookie', invitee.cookie)
      .expect(410)
      .expect({code: 'invite_expired'});

    // Restore expiry; enforce 401 unauthenticated and 403 email_mismatch
    await prisma.workspaceInvite.update({
      where: {id: stored.id},
      data: {expiresAt: new Date(Date.now() + 60_000)},
    });
    await request(app.getHttpServer()).post(`/api/invites/${token2}/accept`).expect(401).expect({code: 'unauthenticated'});
    await request(app.getHttpServer())
      .post(`/api/invites/${token2}/accept`)
      .set('Cookie', other.cookie)
      .expect(403)
      .expect({code: 'email_mismatch'});

    // Concurrent double-accept: exactly one 200 and one 404, invite deleted, user joins as member
    const [a1, a2] = await Promise.all([
      request(app.getHttpServer()).post(`/api/invites/${token2}/accept`).set('Cookie', invitee.cookie),
      request(app.getHttpServer()).post(`/api/invites/${token2}/accept`).set('Cookie', invitee.cookie),
    ]);
    expect([a1.status, a2.status].sort()).toEqual([200, 404]);
    const okRes = a1.status === 200 ? a1 : a2;
    expect(AcceptInviteResponse.parse(okRes.body).workspace.slug).toBe('gamma');

    const membersRes = await request(app.getHttpServer())
      .get('/api/workspaces/gamma/members')
      .set('Cookie', invitee.cookie)
      .expect(200);
    expect(MemberList.parse(membersRes.body).members.find((m) => m.id === invitee.id)?.role).toBe('member');
    const pendingRes = await request(app.getHttpServer())
      .get('/api/workspaces/gamma/invites')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(InviteList.parse(pendingRes.body).invites).toEqual([]);

    // Accepting an invite when already a member preserves existing role (owner stays owner)
    await request(app.getHttpServer())
      .post('/api/workspaces/gamma/invites')
      .set('Cookie', owner.cookie)
      .send({emails: ['inv-owner@oxygen.dev']})
      .expect(201);
    const ownerToken = sendSpy.mock.calls[2]?.[0]?.text.match(/\/invite\/([A-Za-z0-9_-]+)/)?.[1];
    expect(ownerToken).toBeTruthy();
    await request(app.getHttpServer()).post(`/api/invites/${ownerToken}/accept`).set('Cookie', owner.cookie).expect(200);
    const afterOwnerAccept = await request(app.getHttpServer())
      .get('/api/workspaces/gamma/members')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(MemberList.parse(afterOwnerAccept.body).members.find((m) => m.id === owner.id)?.role).toBe('owner');
  });

  it('T-71 manages workspace labels with RBAC, duplicate detection, and NUL/cross-workspace 404s', async () => {
    const owner = await signup('Owner', 'lbl-owner@oxygen.dev');
    const admin = await signup('Admin', 'lbl-admin@oxygen.dev');
    const member = await signup('Member', 'lbl-member@oxygen.dev');
    const guest = await signup('Guest', 'lbl-guest@oxygen.dev');

    const ws1 = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Label WS 1', slug: 'lbl-one'})
      .expect(201);
    const ws2 = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Label WS 2', slug: 'lbl-two'})
      .expect(201);

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws1.body.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws1.body.id, userId: member.id, role: 'member'},
        {workspaceId: ws1.body.id, userId: guest.id, role: 'guest'},
      ],
    });

    // Member & guest cannot create labels (403)
    await request(app.getHttpServer())
      .post('/api/workspaces/lbl-one/labels')
      .set('Cookie', member.cookie)
      .send({name: 'bug', color: 'danger'})
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/workspaces/lbl-one/labels')
      .set('Cookie', guest.cookie)
      .send({name: 'bug', color: 'danger'})
      .expect(403);

    // Owner creates a label with default color; Admin creates another with explicit color
    const created1 = await request(app.getHttpServer())
      .post('/api/workspaces/lbl-one/labels')
      .set('Cookie', owner.cookie)
      .send({name: 'backend'})
      .expect(201);
    const label1 = WorkspaceLabel.parse(created1.body);
    expect(label1.name).toBe('backend');
    expect(label1.color).toBe('neutral');

    const created2 = await request(app.getHttpServer())
      .post('/api/workspaces/lbl-one/labels')
      .set('Cookie', admin.cookie)
      .send({name: 'bug', color: 'danger'})
      .expect(201);
    const label2 = WorkspaceLabel.parse(created2.body);
    expect(label2.color).toBe('danger');

    // Duplicate name -> 409 label_taken
    await request(app.getHttpServer())
      .post('/api/workspaces/lbl-one/labels')
      .set('Cookie', owner.cookie)
      .send({name: 'bug', color: 'info'})
      .expect(409)
      .expect({code: 'label_taken'});

    // Same name in a different workspace is allowed
    const otherWsLabel = await request(app.getHttpServer())
      .post('/api/workspaces/lbl-two/labels')
      .set('Cookie', owner.cookie)
      .send({name: 'bug', color: 'info'})
      .expect(201);

    // All members (including guest) can list labels
    const listRes = await request(app.getHttpServer())
      .get('/api/workspaces/lbl-one/labels')
      .set('Cookie', guest.cookie)
      .expect(200);
    expect(LabelList.parse(listRes.body).labels.map((l) => l.name)).toEqual(['backend', 'bug']);

    // Update label: rename & change color; reject duplicate name; reject NUL & cross-workspace
    const updated = await request(app.getHttpServer())
      .patch(`/api/workspaces/lbl-one/labels/${label1.id}`)
      .set('Cookie', admin.cookie)
      .send({name: 'api', color: 'info'})
      .expect(200);
    expect(WorkspaceLabel.parse(updated.body)).toMatchObject({id: label1.id, name: 'api', color: 'info'});

    await request(app.getHttpServer())
      .patch(`/api/workspaces/lbl-one/labels/${label1.id}`)
      .set('Cookie', owner.cookie)
      .send({name: 'bug'})
      .expect(409)
      .expect({code: 'label_taken'});

    await request(app.getHttpServer())
      .patch('/api/workspaces/lbl-one/labels/bad%00id')
      .set('Cookie', owner.cookie)
      .send({color: 'success'})
      .expect(404)
      .expect({code: 'label_not_found'});

    await request(app.getHttpServer())
      .patch(`/api/workspaces/lbl-one/labels/${otherWsLabel.body.id}`)
      .set('Cookie', owner.cookie)
      .send({color: 'success'})
      .expect(404)
      .expect({code: 'label_not_found'});

    // Member cannot delete (403); Owner/Admin can delete; missing/NUL returns 404
    await request(app.getHttpServer())
      .delete(`/api/workspaces/lbl-one/labels/${label2.id}`)
      .set('Cookie', member.cookie)
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/api/workspaces/lbl-one/labels/${label2.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);
    await request(app.getHttpServer())
      .delete(`/api/workspaces/lbl-one/labels/${label2.id}`)
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'label_not_found'});
    await request(app.getHttpServer())
      .delete('/api/workspaces/lbl-one/labels/bad%00id')
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'label_not_found'});
  });

  it('T-71 manages saved filter views with writer/creator/manager RBAC and ordering', async () => {
    const owner = await signup('Owner', 'view-owner@oxygen.dev');
    const member1 = await signup('Member1', 'view-m1@oxygen.dev');
    const member2 = await signup('Member2', 'view-m2@oxygen.dev');
    const guest = await signup('Guest', 'view-guest@oxygen.dev');

    const ws = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Views WS', slug: 'views-ws'})
      .expect(201);

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.body.id, userId: member1.id, role: 'member'},
        {workspaceId: ws.body.id, userId: member2.id, role: 'member'},
        {workspaceId: ws.body.id, userId: guest.id, role: 'guest'},
      ],
    });

    // Guest cannot create saved views (403)
    await request(app.getHttpServer())
      .post('/api/workspaces/views-ws/views')
      .set('Cookie', guest.cookie)
      .send({name: 'Guest view', filters: {priority: 'urgent'}})
      .expect(403);

    // Member1 and Owner create saved views
    const v1Res = await request(app.getHttpServer())
      .post('/api/workspaces/views-ws/views')
      .set('Cookie', member1.cookie)
      .send({name: 'Urgent mine', filters: {priority: 'urgent', sort: '-dueDate', group: 'status', mine: true}})
      .expect(201);
    const v1 = SavedView.parse(v1Res.body);
    expect(v1.userId).toBe(member1.id);
    expect(v1.filters).toEqual({priority: 'urgent', sort: '-dueDate', group: 'status', mine: true});

    const v2Res = await request(app.getHttpServer())
      .post('/api/workspaces/views-ws/views')
      .set('Cookie', member2.cookie)
      .send({name: 'Search API', filters: {search: 'api'}})
      .expect(201);
    const v2 = SavedView.parse(v2Res.body);

    // All members (including guest) can list views in creation order
    const listRes = await request(app.getHttpServer())
      .get('/api/workspaces/views-ws/views')
      .set('Cookie', guest.cookie)
      .expect(200);
    expect(SavedViewList.parse(listRes.body).views.map((v) => v.id)).toEqual([v1.id, v2.id]);

    // Member2 cannot delete Member1's view (403); Guest cannot delete (403)
    await request(app.getHttpServer())
      .delete(`/api/workspaces/views-ws/views/${v1.id}`)
      .set('Cookie', member2.cookie)
      .expect(403)
      .expect({code: 'forbidden'});
    await request(app.getHttpServer())
      .delete(`/api/workspaces/views-ws/views/${v1.id}`)
      .set('Cookie', guest.cookie)
      .expect(403);

    // Member1 can delete their own view
    await request(app.getHttpServer())
      .delete(`/api/workspaces/views-ws/views/${v1.id}`)
      .set('Cookie', member1.cookie)
      .expect(204);

    // Owner can delete Member2's view
    await request(app.getHttpServer())
      .delete(`/api/workspaces/views-ws/views/${v2.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);

    // Missing and NUL viewId -> 404 view_not_found
    await request(app.getHttpServer())
      .delete(`/api/workspaces/views-ws/views/${v2.id}`)
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'view_not_found'});
    await request(app.getHttpServer())
      .delete('/api/workspaces/views-ws/views/bad%00id')
      .set('Cookie', owner.cookie)
      .expect(404)
      .expect({code: 'view_not_found'});
  });
});
