import type {Project, Session, Workspace, WorkspaceRole} from '@oxygen-pm/shared';

/** In-memory mock data. Lives as long as the page: a full reload resets it. */
export type MockUser = {id: string; name: string; email: string; password: string};
export type MockMembership = {userId: string; workspaceId: string; role: WorkspaceRole};
export type MockProject = Project & {workspaceId: string};

/** Keeps the mock sign-in across reloads in this tab, so deep links work in dev and tests. */
export const MOCK_SESSION_KEY = 'oxygen.mock.session';
const storage = () => (typeof sessionStorage === 'undefined' ? null : sessionStorage);

export const db = {
  users: [{id: 'u_ada', name: 'Ada Lovelace', email: 'ada@oxygen.dev', password: 'oxygen-demo'}] as MockUser[],
  workspaces: [{id: 'w_acme', slug: 'acme', name: 'Acme'}] as Workspace[],
  memberships: [{userId: 'u_ada', workspaceId: 'w_acme', role: 'owner'}] as MockMembership[],
  projects: [
    {id: 'p_getting_started', workspaceId: 'w_acme', key: 'GS', name: 'Getting started', status: 'active'},
  ] as MockProject[],
  passwordResets: [] as string[],
  invites: [] as {workspaceId: string; email: string}[],
  /** The signed-in user, set by login and signup, cleared by logout. */
  get sessionUserId(): string | null {
    const id = storage()?.getItem(MOCK_SESSION_KEY) ?? null;
    // A user created by signup is gone after a reload: treat it as signed out.
    return db.users.some((u) => u.id === id) ? id : null;
  },
  set sessionUserId(id: string | null) {
    if (id) storage()?.setItem(MOCK_SESSION_KEY, id);
    else storage()?.removeItem(MOCK_SESSION_KEY);
  },
};

export function sessionFor(userId: string): Session {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error(`mock user ${userId} missing`);
  const workspaces = db.memberships
    .filter((m) => m.userId === userId)
    .flatMap((m) => {
      const workspace = db.workspaces.find((w) => w.id === m.workspaceId);
      return workspace ? [{slug: workspace.slug, name: workspace.name, role: m.role}] : [];
    });
  return {user: {id: user.id, name: user.name, email: user.email}, workspaces};
}
