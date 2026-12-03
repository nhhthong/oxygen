import type {Project, Workspace, WorkspaceRole} from '@oxygen-pm/shared';

/** In-memory mock data. Lives as long as the page: a full reload resets it. */
export type MockUser = {id: string; name: string; email: string; password: string};
export type MockMembership = {userId: string; workspaceId: string; role: WorkspaceRole};
export type MockProject = Project & {workspaceId: string};

export const db = {
  users: [{id: 'u_ada', name: 'Ada Lovelace', email: 'ada@oxygen.dev', password: 'oxygen-demo'}] as MockUser[],
  workspaces: [{id: 'w_acme', slug: 'acme', name: 'Acme'}] as Workspace[],
  memberships: [{userId: 'u_ada', workspaceId: 'w_acme', role: 'owner'}] as MockMembership[],
  projects: [
    {id: 'p_getting_started', workspaceId: 'w_acme', key: 'GS', name: 'Getting started', status: 'active'},
  ] as MockProject[],
  passwordResets: [] as string[],
};
