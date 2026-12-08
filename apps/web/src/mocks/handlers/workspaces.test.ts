import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {workspaceAccess} from './access';
import {
  acceptInvite,
  changeMemberRole,
  createLabel,
  createSavedView,
  deleteLabel,
  deleteSavedView,
  listLabels,
  listSavedViews,
  previewInvite,
  removeMember,
  updateLabel,
} from './workspaces';

const W = 'w_acme';
// Seed: u_ada owner, u_p1 admin, u_p2.. members.
let memberships: typeof db.memberships;
let projectMembers: typeof db.projectMembers;
let invites: typeof db.invites;
let labels: typeof db.labels;
let savedViews: typeof db.savedViews;
beforeEach(() => {
  memberships = db.memberships.map((m) => ({...m}));
  projectMembers = [...db.projectMembers];
  invites = db.invites.map((i) => ({...i}));
  labels = db.labels.map((l) => ({...l}));
  savedViews = db.savedViews.map((v) => ({...v, filters: {...v.filters}}));
});
afterEach(() => {
  db.memberships = memberships;
  db.projectMembers = projectMembers;
  db.invites = invites;
  db.labels = labels;
  db.savedViews = savedViews;
});
const role = (userId: string) => db.memberships.find((m) => m.workspaceId === W && m.userId === userId)?.role;

describe('changeMemberRole', () => {
  it('lets an admin change a member, but not touch the Owner role', () => {
    expect(changeMemberRole(W, 'admin', 'u_p2', 'admin')).toBeNull();
    expect(role('u_p2')).toBe('admin');
    expect(changeMemberRole(W, 'admin', 'u_p3', 'owner')).toEqual({code: 'forbidden', status: 403});
    expect(changeMemberRole(W, 'admin', 'u_ada', 'member')).toEqual({code: 'forbidden', status: 403});
    expect(role('u_p3')).toBe('member');
    expect(role('u_ada')).toBe('owner');
  });

  it('keeps at least one Owner', () => {
    expect(changeMemberRole(W, 'owner', 'u_ada', 'admin')).toEqual({code: 'last_owner', status: 409});
    expect(changeMemberRole(W, 'owner', 'u_p1', 'owner')).toBeNull();
    expect(changeMemberRole(W, 'owner', 'u_ada', 'admin')).toBeNull();
    expect(role('u_ada')).toBe('admin');
  });

  it('reports an unknown member', () => {
    expect(changeMemberRole(W, 'owner', 'u_nobody', 'admin')).toEqual({code: 'member_not_found', status: 404});
  });
});

describe('removeMember', () => {
  it('drops the member from the workspace, its projects, and unassigns their workspace tasks', () => {
    const savedAssignees = new Map(db.tasks.map((t) => [t.id, t.assigneeId]));
    try {
      const wsProjectIds = new Set(db.projects.filter((p) => p.workspaceId === W).map((p) => p.id));
      const assignedBefore = db.tasks.filter((t) => wsProjectIds.has(t.projectId) && t.assigneeId === 'u_p2');
      expect(assignedBefore.length).toBeGreaterThan(0);

      const before = db.projectMembers.filter((m) => m.userId === 'u_p2').length;
      expect(before).toBeGreaterThan(0);
      expect(removeMember(W, 'admin', 'u_p2')).toBeNull();
      expect(role('u_p2')).toBeUndefined();
      expect(db.projectMembers.some((m) => m.userId === 'u_p2')).toBe(false);
      expect(db.tasks.some((t) => wsProjectIds.has(t.projectId) && t.assigneeId === 'u_p2')).toBe(false);
      expect(removeMember(W, 'admin', 'u_p2')).toEqual({code: 'member_not_found', status: 404});
    } finally {
      for (const task of db.tasks) task.assigneeId = savedAssignees.get(task.id) ?? null;
    }
  });

  it('keeps the last Owner, and only an Owner removes an Owner', () => {
    expect(removeMember(W, 'owner', 'u_ada')).toEqual({code: 'last_owner', status: 409});
    changeMemberRole(W, 'owner', 'u_p1', 'owner');
    expect(removeMember(W, 'admin', 'u_ada')).toEqual({code: 'forbidden', status: 403});
    expect(removeMember(W, 'owner', 'u_ada')).toBeNull();
  });
});

describe('workspaceAccess', () => {
  it('answers a non-member like an unknown workspace and a member of the wrong role with 403', () => {
    db.users.push({id: 'u_outsider', name: 'Out Sider', email: 'out@example.com', password: 'x'});
    try {
      expect(workspaceAccess('u_outsider', 'acme')).toEqual({code: 'workspace_not_found', status: 404});
    } finally {
      db.users.pop();
    }
    expect(workspaceAccess('u_p2', 'acme', ['owner', 'admin'])).toEqual({code: 'forbidden', status: 403});
    expect(workspaceAccess('u_p2', 'acme')).toMatchObject({role: 'member'});
  });
});

describe('invites', () => {
  it('previews valid invites and rejects unknown or expired tokens', () => {
    expect(previewInvite('demo-invite-token')).toMatchObject({
      workspaceName: 'Acme',
      workspaceSlug: 'acme',
      email: 'invited@oxygen.dev',
    });
    expect(previewInvite('no-such-token')).toEqual({code: 'invite_not_found', status: 404});
    expect(previewInvite('expired-invite-token')).toEqual({code: 'invite_expired', status: 410});
  });

  it('enforces auth, email match, idempotent join, and invite removal on accept', () => {
    expect(acceptInvite('demo-invite-token', null)).toEqual({code: 'unauthenticated', status: 401});
    expect(acceptInvite('no-such-token', 'u_ada')).toEqual({code: 'invite_not_found', status: 404});
    expect(acceptInvite('expired-invite-token', 'u_ada')).toEqual({code: 'invite_expired', status: 410});
    expect(acceptInvite('demo-invite-token', 'u_ada')).toEqual({code: 'email_mismatch', status: 403});

    db.users.push({id: 'u_invited', name: 'Invited User', email: 'invited@oxygen.dev', password: 'x'});
    try {
      const joined = acceptInvite('demo-invite-token', 'u_invited');
      expect(joined).toMatchObject({workspace: {id: W, slug: 'acme'}});
      expect(role('u_invited')).toBe('member');
      expect(acceptInvite('demo-invite-token', 'u_invited')).toEqual({code: 'invite_not_found', status: 404});
    } finally {
      db.users.pop();
    }

    // Existing owner accepting an invite keeps their owner role and clears the invite
    db.invites.push({
      workspaceId: W,
      email: 'ada@oxygen.dev',
      token: 'owner-invite-token',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      invitedById: 'u_p1',
    });
    expect(acceptInvite('owner-invite-token', 'u_ada')).toMatchObject({workspace: {id: W, slug: 'acme'}});
    expect(role('u_ada')).toBe('owner');
    expect(db.invites.some((i) => i.token === 'owner-invite-token')).toBe(false);
  });
});

describe('labels', () => {
  it('creates, lists, updates, deletes labels and enforces uniqueness and 404s', () => {
    const created = createLabel(W, {name: 'urgent-fix', color: 'warning'});
    expect('id' in created).toBe(true);
    if (!('id' in created)) return;
    expect(created).toMatchObject({name: 'urgent-fix', color: 'warning'});
    expect(createLabel(W, {name: 'urgent-fix', color: 'info'})).toEqual({code: 'label_taken', status: 409});

    expect(listLabels(W).labels.map((l) => l.name)).toContain('urgent-fix');

    const updated = updateLabel(W, created.id, {name: 'ops', color: 'success'});
    expect(updated).toMatchObject({id: created.id, name: 'ops', color: 'success'});
    expect(updateLabel(W, created.id, {name: 'bug'})).toEqual({code: 'label_taken', status: 409});
    expect(updateLabel(W, 'missing', {color: 'info'})).toEqual({code: 'label_not_found', status: 404});
    expect(updateLabel(W, 'bad\0id', {color: 'info'})).toEqual({code: 'label_not_found', status: 404});

    expect(deleteLabel(W, created.id)).toBeNull();
    expect(deleteLabel(W, created.id)).toEqual({code: 'label_not_found', status: 404});
    expect(deleteLabel(W, 'bad\0id')).toEqual({code: 'label_not_found', status: 404});
  });
});

describe('savedViews', () => {
  it('creates, lists in creation order, and enforces creator/manager delete RBAC', () => {
    const v1 = createSavedView(W, 'u_p2', {
      name: 'High priority',
      filters: {priority: 'high', sort: '-dueDate', group: 'status', mine: true},
    });
    const v2 = createSavedView(W, 'u_p3', {name: 'My search', filters: {search: 'api'}});
    expect(listSavedViews(W).views.map((v) => v.id)).toEqual([v1.id, v2.id]);

    expect(deleteSavedView(W, v1.id, 'u_p3', 'member')).toEqual({code: 'forbidden', status: 403});
    expect(deleteSavedView(W, v1.id, 'u_p2', 'member')).toBeNull();
    expect(deleteSavedView(W, v2.id, 'u_ada', 'owner')).toBeNull();
    expect(deleteSavedView(W, v2.id, 'u_ada', 'owner')).toEqual({code: 'view_not_found', status: 404});
    expect(deleteSavedView(W, 'bad\0id', 'u_ada', 'owner')).toEqual({code: 'view_not_found', status: 404});
  });
});
