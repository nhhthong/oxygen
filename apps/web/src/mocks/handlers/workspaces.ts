import {
  CreateWorkspaceRequest,
  DEFAULT_TASK_STATUSES,
  InviteMembersRequest,
  MEMBER_MANAGERS,
  UpdateMemberRoleRequest,
  type ApiErrorBody,
  type InviteList,
  type InviteMembersResponse,
  type MemberList,
  type Workspace,
  type WorkspaceHome,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, toProject} from '../db';
import {workspaceAccess} from './access';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

type Failure = {code: string; status: number};

/**
 * Changes a member's role. Owners and admins manage members, but only an Owner grants or changes the
 * Owner role, and the workspace always keeps at least one Owner.
 */
export function changeMemberRole(workspaceId: string, actor: WorkspaceRole, userId: string, role: WorkspaceRole): Failure | null {
  const membership = db.memberships.find((m) => m.workspaceId === workspaceId && m.userId === userId);
  if (!membership) return {code: 'member_not_found', status: 404};
  if (actor !== 'owner' && (membership.role === 'owner' || role === 'owner')) return {code: 'forbidden', status: 403};
  if (membership.role === 'owner' && role !== 'owner' && ownerCount(workspaceId) === 1) return {code: 'last_owner', status: 409};
  membership.role = role;
  return null;
}

/** Removes a member from the workspace and from its projects; same rules as `changeMemberRole`. */
export function removeMember(workspaceId: string, actor: WorkspaceRole, userId: string): Failure | null {
  const index = db.memberships.findIndex((m) => m.workspaceId === workspaceId && m.userId === userId);
  const membership = db.memberships[index];
  if (!membership) return {code: 'member_not_found', status: 404};
  if (actor !== 'owner' && membership.role === 'owner') return {code: 'forbidden', status: 403};
  if (membership.role === 'owner' && ownerCount(workspaceId) === 1) return {code: 'last_owner', status: 409};
  db.memberships.splice(index, 1);
  const projectIds = new Set(db.projects.filter((p) => p.workspaceId === workspaceId).map((p) => p.id));
  db.projectMembers = db.projectMembers.filter((m) => !(m.userId === userId && projectIds.has(m.projectId)));
  for (const project of db.projects) {
    if (project.workspaceId === workspaceId && project.leadId === userId) project.leadId = null;
  }
  for (const task of db.tasks) {
    if (projectIds.has(task.projectId) && task.assigneeId === userId) task.assigneeId = null;
  }
  return null;
}

const ownerCount = (workspaceId: string) => db.memberships.filter((m) => m.workspaceId === workspaceId && m.role === 'owner').length;

export const workspaceHandlers = [
  http.post('*/api/workspaces/:slug/invites', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const {workspace} = access;
    const parsed = InviteMembersRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    // Accepted and stored; nothing is delivered in phase 1.
    for (const email of parsed.data.emails) db.invites.push({workspaceId: workspace.id, email: email.toLowerCase()});
    return HttpResponse.json({invited: parsed.data.emails.length} satisfies InviteMembersResponse, {status: 201});
  }),
  http.post('*/api/workspaces', async ({request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const parsed = CreateWorkspaceRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    if (db.workspaces.some((w) => w.slug === parsed.data.slug)) return error('slug_taken', 409);

    const workspace: Workspace = {id: `w_${parsed.data.slug}`, slug: parsed.data.slug, name: parsed.data.name};
    db.workspaces.push(workspace);
    db.memberships.push({userId, workspaceId: workspace.id, role: 'owner'});
    // Every new workspace starts with a sample project so Home is never empty.
    const projectId = `p_${workspace.slug}_gs`;
    db.projects.push({
      id: projectId,
      workspaceId: workspace.id,
      key: 'GS',
      name: 'Getting started',
      status: 'active',
      statuses: [...DEFAULT_TASK_STATUSES],
      color: 'green',
      description: '',
      leadId: userId,
      startDate: null,
      endDate: null,
    });
    db.projectMembers.push({projectId, userId});
    return HttpResponse.json(workspace satisfies Workspace, {status: 201});
  }),
  http.get('*/api/workspaces/:slug/invites', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const invites = db.invites.filter((i) => i.workspaceId === access.workspace.id).map(({email}) => ({email}));
    return HttpResponse.json({invites} satisfies InviteList);
  }),
  http.patch('*/api/workspaces/:slug/members/:userId', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const parsed = UpdateMemberRoleRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const failure = changeMemberRole(access.workspace.id, access.role, String(params.userId), parsed.data.role);
    return failure ? error(failure.code, failure.status) : new HttpResponse(null, {status: 204});
  }),
  http.delete('*/api/workspaces/:slug/members/:userId', ({params}) => {
    // Anyone may leave; removing someone else takes a manager.
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const userId = String(params.userId);
    if (userId !== db.sessionUserId && !(MEMBER_MANAGERS as readonly string[]).includes(access.role)) return error('forbidden', 403);
    const failure = removeMember(access.workspace.id, access.role, userId);
    return failure ? error(failure.code, failure.status) : new HttpResponse(null, {status: 204});
  }),
  http.get('*/api/workspaces/:slug/members', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const {workspace} = access;
    const members = db.memberships
      .filter((m) => m.workspaceId === workspace.id)
      .flatMap((m) => {
        const user = db.users.find((u) => u.id === m.userId);
        return user ? [{id: user.id, name: user.name, email: user.email, role: m.role}] : [];
      });
    return HttpResponse.json({members} satisfies MemberList);
  }),
  http.get('*/api/workspaces/:slug', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) {
      return HttpResponse.json({code: access.code} satisfies ApiErrorBody, {status: access.status});
    }
    const {workspace} = access;
    const projects = db.projects.filter((p) => p.workspaceId === workspace.id).map(toProject);
    return HttpResponse.json({workspace, projects} satisfies WorkspaceHome);
  }),
];
