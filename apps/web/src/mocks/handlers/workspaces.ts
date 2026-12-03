import {CreateWorkspaceRequest, DEFAULT_TASK_STATUSES, InviteMembersRequest, type InviteMembersResponse, type ApiErrorBody, type Workspace, type WorkspaceHome, type MemberList} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, toProject} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

export const workspaceHandlers = [
  http.post('*/api/workspaces/:slug/invites', async ({params, request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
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
  http.get('*/api/workspaces/:slug/members', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const members = db.memberships
      .filter((m) => m.workspaceId === workspace.id)
      .flatMap((m) => {
        const user = db.users.find((u) => u.id === m.userId);
        return user ? [{id: user.id, name: user.name, email: user.email, role: m.role}] : [];
      });
    return HttpResponse.json({members} satisfies MemberList);
  }),
  http.get('*/api/workspaces/:slug', ({params}) => {
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) {
      return HttpResponse.json({code: 'workspace_not_found'} satisfies ApiErrorBody, {status: 404});
    }
    const projects = db.projects.filter((p) => p.workspaceId === workspace.id).map(toProject);
    return HttpResponse.json({workspace, projects} satisfies WorkspaceHome);
  }),
];
