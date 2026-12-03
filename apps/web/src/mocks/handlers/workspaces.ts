import {CreateWorkspaceRequest, Project, type ApiErrorBody, type Workspace, type WorkspaceHome} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

export const workspaceHandlers = [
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
    db.projects.push({id: `p_${workspace.slug}_gs`, workspaceId: workspace.id, key: 'GS', name: 'Getting started', status: 'active'});
    return HttpResponse.json(workspace satisfies Workspace, {status: 201});
  }),
  http.get('*/api/workspaces/:slug', ({params}) => {
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) {
      return HttpResponse.json({code: 'workspace_not_found'} satisfies ApiErrorBody, {status: 404});
    }
    // Parsing strips the mock-only `workspaceId` field.
    const projects = db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => Project.parse(p));
    return HttpResponse.json({workspace, projects} satisfies WorkspaceHome);
  }),
];
