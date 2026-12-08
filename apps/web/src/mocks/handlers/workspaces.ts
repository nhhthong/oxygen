import {
  CreateLabelRequest,
  CreateSavedViewRequest,
  CreateWorkspaceRequest,
  DEFAULT_TASK_STATUSES,
  InviteMembersRequest,
  MEMBER_MANAGERS,
  UpdateLabelRequest,
  UpdateMemberRoleRequest,
  WORKSPACE_WRITERS,
  type AcceptInviteResponse,
  type ApiErrorBody,
  type InviteList,
  type InviteMembersResponse,
  type InvitePreviewResponse,
  type LabelList,
  type MemberList,
  type SavedView,
  type SavedViewList,
  type Workspace,
  type WorkspaceHome,
  type WorkspaceLabel,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, toProject} from '../db';
import {accessibleMockProjects, workspaceAccess} from './access';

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

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
let inviteSeq = 1;

export function previewInvite(token: string): InvitePreviewResponse | Failure {
  const invite = db.invites.find((i) => i.token === token);
  if (!invite) return {code: 'invite_not_found', status: 404};
  if (Date.parse(invite.expiresAt) <= Date.now()) return {code: 'invite_expired', status: 410};
  const workspace = db.workspaces.find((w) => w.id === invite.workspaceId);
  if (!workspace) return {code: 'invite_not_found', status: 404};
  return {workspaceName: workspace.name, workspaceSlug: workspace.slug, email: invite.email, expiresAt: invite.expiresAt};
}

export function acceptInvite(token: string, userId: string | null): AcceptInviteResponse | Failure {
  if (!userId) return {code: 'unauthenticated', status: 401};
  const user = db.users.find((u) => u.id === userId);
  if (!user) return {code: 'unauthenticated', status: 401};
  const index = db.invites.findIndex((i) => i.token === token);
  const invite = db.invites[index];
  if (!invite) return {code: 'invite_not_found', status: 404};
  if (Date.parse(invite.expiresAt) <= Date.now()) return {code: 'invite_expired', status: 410};
  const workspace = db.workspaces.find((w) => w.id === invite.workspaceId);
  if (!workspace) return {code: 'invite_not_found', status: 404};
  if (user.email.toLowerCase() !== invite.email.toLowerCase()) return {code: 'email_mismatch', status: 403};
  if (!db.memberships.some((m) => m.workspaceId === workspace.id && m.userId === user.id)) {
    db.memberships.push({userId: user.id, workspaceId: workspace.id, role: 'member'});
  }
  db.invites.splice(index, 1);
  return {workspace};
}

const ownerCount = (workspaceId: string) => db.memberships.filter((m) => m.workspaceId === workspaceId && m.role === 'owner').length;

let labelSeq = 1;
let viewSeq = 1;

const toLabel = ({id, name, color, createdAt}: (typeof db.labels)[number]): WorkspaceLabel => ({id, name, color, createdAt});
const toSavedView = ({id, name, userId, filters, createdAt}: (typeof db.savedViews)[number]): SavedView => ({
  id,
  name,
  userId,
  filters,
  createdAt,
});

export function listLabels(workspaceId: string): LabelList {
  const labels = db.labels
    .filter((l) => l.workspaceId === workspaceId)
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    .map(toLabel);
  return {labels};
}

export function createLabel(workspaceId: string, body: CreateLabelRequest): WorkspaceLabel | Failure {
  if (db.labels.some((l) => l.workspaceId === workspaceId && l.name === body.name)) {
    return {code: 'label_taken', status: 409};
  }
  const row = {
    id: `lbl_${labelSeq++}`,
    workspaceId,
    name: body.name,
    color: body.color ?? 'neutral',
    createdAt: new Date().toISOString(),
  };
  db.labels.push(row);
  return toLabel(row);
}

export function updateLabel(workspaceId: string, labelId: string, body: UpdateLabelRequest): WorkspaceLabel | Failure {
  if (!labelId || labelId.includes('\0')) return {code: 'label_not_found', status: 404};
  const row = db.labels.find((l) => l.workspaceId === workspaceId && l.id === labelId);
  if (!row) return {code: 'label_not_found', status: 404};
  if (
    body.name !== undefined &&
    db.labels.some((l) => l.workspaceId === workspaceId && l.id !== labelId && l.name === body.name)
  ) {
    return {code: 'label_taken', status: 409};
  }
  if (body.name !== undefined) row.name = body.name;
  if (body.color !== undefined) row.color = body.color;
  return toLabel(row);
}

export function deleteLabel(workspaceId: string, labelId: string): Failure | null {
  if (!labelId || labelId.includes('\0')) return {code: 'label_not_found', status: 404};
  const index = db.labels.findIndex((l) => l.workspaceId === workspaceId && l.id === labelId);
  if (index === -1) return {code: 'label_not_found', status: 404};
  db.labels.splice(index, 1);
  return null;
}

export function listSavedViews(workspaceId: string): SavedViewList {
  const views = db.savedViews
    .filter((v) => v.workspaceId === workspaceId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map(toSavedView);
  return {views};
}

export function createSavedView(workspaceId: string, userId: string, body: CreateSavedViewRequest): SavedView {
  const row = {
    id: `view_${viewSeq++}`,
    workspaceId,
    userId,
    name: body.name,
    filters: body.filters,
    createdAt: new Date().toISOString(),
  };
  db.savedViews.push(row);
  return toSavedView(row);
}

export function deleteSavedView(
  workspaceId: string,
  viewId: string,
  actorUserId: string,
  actorRole: WorkspaceRole,
): Failure | null {
  if (!viewId || viewId.includes('\0')) return {code: 'view_not_found', status: 404};
  const index = db.savedViews.findIndex((v) => v.workspaceId === workspaceId && v.id === viewId);
  const view = db.savedViews[index];
  if (!view) return {code: 'view_not_found', status: 404};
  if (view.userId !== actorUserId && !(MEMBER_MANAGERS as readonly string[]).includes(actorRole)) {
    return {code: 'forbidden', status: 403};
  }
  db.savedViews.splice(index, 1);
  return null;
}

export const workspaceHandlers = [
  http.get('*/api/invites/:token', ({params}) => {
    const result = previewInvite(String(params.token));
    return 'code' in result ? error(result.code, result.status) : HttpResponse.json(result satisfies InvitePreviewResponse);
  }),
  http.post('*/api/invites/:token/accept', ({params}) => {
    const result = acceptInvite(String(params.token), db.sessionUserId);
    return 'code' in result ? error(result.code, result.status) : HttpResponse.json(result satisfies AcceptInviteResponse);
  }),
  http.post('*/api/workspaces/:slug/invites', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const {workspace} = access;
    const parsed = InviteMembersRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
    const invitedById = db.sessionUserId ?? 'u_ada';
    for (const raw of parsed.data.emails) {
      const email = raw.toLowerCase();
      const token = `mock-invite-${inviteSeq++}`;
      const existing = db.invites.find((i) => i.workspaceId === workspace.id && i.email === email);
      if (existing) {
        existing.token = token;
        existing.expiresAt = expiresAt;
        existing.invitedById = invitedById;
      } else {
        db.invites.push({workspaceId: workspace.id, email, token, expiresAt, invitedById});
      }
    }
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
  http.get('*/api/workspaces/:slug/labels', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    return HttpResponse.json(listLabels(access.workspace.id) satisfies LabelList);
  }),
  http.post('*/api/workspaces/:slug/labels', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const parsed = CreateLabelRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const result = createLabel(access.workspace.id, parsed.data);
    return 'code' in result ? error(result.code, result.status) : HttpResponse.json(result satisfies WorkspaceLabel, {status: 201});
  }),
  http.patch('*/api/workspaces/:slug/labels/:labelId', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const parsed = UpdateLabelRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const result = updateLabel(access.workspace.id, String(params.labelId), parsed.data);
    return 'code' in result ? error(result.code, result.status) : HttpResponse.json(result satisfies WorkspaceLabel);
  }),
  http.delete('*/api/workspaces/:slug/labels/:labelId', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const failure = deleteLabel(access.workspace.id, String(params.labelId));
    return failure ? error(failure.code, failure.status) : new HttpResponse(null, {status: 204});
  }),
  http.get('*/api/workspaces/:slug/views', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    return HttpResponse.json(listSavedViews(access.workspace.id) satisfies SavedViewList);
  }),
  http.post('*/api/workspaces/:slug/views', async ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const parsed = CreateSavedViewRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const created = createSavedView(access.workspace.id, db.sessionUserId!, parsed.data);
    return HttpResponse.json(created satisfies SavedView, {status: 201});
  }),
  http.delete('*/api/workspaces/:slug/views/:viewId', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const failure = deleteSavedView(access.workspace.id, String(params.viewId), db.sessionUserId!, access.role);
    return failure ? error(failure.code, failure.status) : new HttpResponse(null, {status: 204});
  }),
  http.get('*/api/workspaces/:slug', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) {
      return HttpResponse.json({code: access.code} satisfies ApiErrorBody, {status: access.status});
    }
    const {workspace, role} = access;
    const projects = accessibleMockProjects(workspace.id, db.sessionUserId!, role).map(toProject);
    return HttpResponse.json({workspace, projects} satisfies WorkspaceHome);
  }),
];
