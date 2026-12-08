import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {workspaceAccess} from './access';
import {changeMemberRole, removeMember} from './workspaces';

const W = 'w_acme';
// Seed: u_ada owner, u_p1 admin, u_p2.. members.
let memberships: typeof db.memberships;
let projectMembers: typeof db.projectMembers;
beforeEach(() => {
  memberships = db.memberships.map((m) => ({...m}));
  projectMembers = [...db.projectMembers];
});
afterEach(() => {
  db.memberships = memberships;
  db.projectMembers = projectMembers;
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
