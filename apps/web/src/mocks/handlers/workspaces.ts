import {Project, type ApiErrorBody, type WorkspaceHome} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

export const workspaceHandlers = [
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
