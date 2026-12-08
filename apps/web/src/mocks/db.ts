import {
  Project,
  type ApiToken,
  type ChatMessage,
  type Conversation,
  type CycleStatus,
  type LlmProvider,
  type Notification,
  type SavedView,
  type Session,
  type TaskAttachment,
  type TaskStatus,
  type WorkspaceLabel,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {buildSeed} from './seed';

/** In-memory mock data. Lives as long as the page: a full reload resets it. */
export type MockUser = {id: string; name: string; email: string; password: string};
export type MockMembership = {userId: string; workspaceId: string; role: WorkspaceRole};
/** Members live in the project-member table, not on the row. */
export type MockProject = Omit<Project, 'memberIds'> & {workspaceId: string; statuses: TaskStatus[]; nextTaskSeq?: number};
export type MockProjectMember = {projectId: string; userId: string};
export type MockCycle = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  status: CycleStatus;
  createdAt: string;
  updatedAt: string;
};
export type MockConversation = Conversation & {workspaceId: string; userId: string};
/** The mock keeps the secret to show it once; a real API stores only its hash. */
export type MockApiToken = ApiToken & {userId: string; secret: string};
export type MockLlmKey = {workspaceId: string; provider: LlmProvider; apiKey: string; baseUrl: string | null; model: string | null; updatedAt: string};
export type MockInvite = {workspaceId: string; email: string; token: string; expiresAt: string; invitedById: string};
export type MockTaskWatcher = {taskId: string; userId: string};
export type MockTaskDependency = {
  id: string;
  sourceTaskId: string;
  targetTaskId: string;
  type: 'blocks' | 'relates_to';
  createdAt: string;
};
export type MockWorkspaceLabel = WorkspaceLabel & {workspaceId: string};
export type MockSavedView = SavedView & {workspaceId: string};

/** Keeps the mock sign-in across reloads in this tab, so deep links work in dev and tests. */
export const MOCK_SESSION_KEY = 'oxygen.mock.session';
const storage = () => (typeof sessionStorage === 'undefined' ? null : sessionStorage);

const seed = buildSeed(new Date());

function buildInitialWatchers(data: ReturnType<typeof buildSeed>): MockTaskWatcher[] {
  const seen = new Set<string>();
  const list: MockTaskWatcher[] = [];
  const add = (taskId: string, userId: string | null) => {
    if (!userId) return;
    const key = `${taskId}:${userId}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({taskId, userId});
  };
  for (const task of data.tasks) {
    add(task.id, task.creatorId);
    add(task.id, task.assigneeId);
  }
  for (const comment of data.comments) {
    add(comment.taskId, comment.authorId);
  }
  return list;
}

function buildInitialNotifications(data: ReturnType<typeof buildSeed>): Notification[] {
  const now = Date.now();
  const actor1 = data.users.find((u) => u.id === 'u_p1');
  const actor2 = data.users.find((u) => u.id === 'u_p2');
  const task1 = data.tasks[0];
  const task2 = data.tasks[1];
  const task3 = data.tasks[2];
  return [
    {
      id: 'notif_1',
      workspaceId: 'w_acme',
      userId: 'u_ada',
      type: 'assigned',
      title: `Assigned to ${task1?.key ?? 'OXY-1'}`,
      body: task1?.title ?? 'Review onboarding checklist',
      taskKey: task1?.key ?? 'OXY-1',
      actorId: actor1?.id ?? 'u_p1',
      actorName: actor1?.name ?? 'Teammate',
      viaAgent: false,
      readAt: null,
      createdAt: new Date(now - 15 * 60_000).toISOString(),
    },
    {
      id: 'notif_2',
      workspaceId: 'w_acme',
      userId: 'u_ada',
      type: 'agent_action',
      title: `Agent updated ${task2?.key ?? 'OXY-2'}`,
      body: task2?.title ?? 'Moved to In Progress by Oxygen Assistant',
      taskKey: task2?.key ?? 'OXY-2',
      actorId: actor2?.id ?? 'u_p2',
      actorName: actor2?.name ?? 'Teammate',
      viaAgent: true,
      readAt: null,
      createdAt: new Date(now - 45 * 60_000).toISOString(),
    },
    {
      id: 'notif_3',
      workspaceId: 'w_acme',
      userId: 'u_ada',
      type: 'mentioned',
      title: `Mentioned you on ${task3?.key ?? 'OXY-3'}`,
      body: '@ada can you take a look before the release cut?',
      taskKey: task3?.key ?? 'OXY-3',
      actorId: actor1?.id ?? 'u_p1',
      actorName: actor1?.name ?? 'Teammate',
      viaAgent: false,
      readAt: new Date(now - 3 * 3_600_000).toISOString(),
      createdAt: new Date(now - 5 * 3_600_000).toISOString(),
    },
  ];
}

function buildInitialCycles(data: ReturnType<typeof buildSeed>): MockCycle[] {
  const now = Date.now();
  const day = 86_400_000;
  const iso = (offsetDays: number) => new Date(now + offsetDays * day).toISOString();
  const sprint1: MockCycle = {
    id: 'cyc_oxy_1',
    projectId: 'p_oxy',
    name: 'Sprint 1',
    description: 'Initial foundation and core task workflows.',
    startDate: iso(-28),
    endDate: iso(-14),
    status: 'completed',
    createdAt: iso(-30),
    updatedAt: iso(-14),
  };
  const sprint2: MockCycle = {
    id: 'cyc_oxy_2',
    projectId: 'p_oxy',
    name: 'Sprint 2',
    description: 'Planning cycles and team velocity improvements.',
    startDate: iso(-7),
    endDate: iso(7),
    status: 'active',
    createdAt: iso(-10),
    updatedAt: iso(-7),
  };
  const oxyTasks = data.tasks.filter((t) => t.projectId === 'p_oxy');
  const doneOxy = oxyTasks.filter((t) => t.status.category === 'done');
  const openOxy = oxyTasks.filter((t) => t.status.category !== 'done' && t.status.category !== 'canceled');
  for (const t of doneOxy.slice(0, 2)) {
    t.cycleId = sprint1.id;
  }
  for (const t of openOxy.slice(0, 3)) {
    t.cycleId = sprint2.id;
  }
  if (doneOxy[2]) {
    doneOxy[2].cycleId = sprint2.id;
  }
  return [sprint1, sprint2];
}

export const db = {
  ...seed,
  cycles: buildInitialCycles(seed),
  passwordResets: [] as string[],
  resetTokens: new Map<string, string>([['valid-reset-token', 'u_ada']]),
  invites: [
    {
      workspaceId: 'w_acme',
      email: 'invited@oxygen.dev',
      token: 'demo-invite-token',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      invitedById: 'u_ada',
    },
    {
      workspaceId: 'w_acme',
      email: 'expired@oxygen.dev',
      token: 'expired-invite-token',
      expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      invitedById: 'u_ada',
    },
  ] as MockInvite[],
  conversations: [] as MockConversation[],
  messages: [] as ChatMessage[],
  apiTokens: [] as MockApiToken[],
  llmKeys: [] as MockLlmKey[],
  attachments: [] as TaskAttachment[],
  watchers: buildInitialWatchers(seed),
  dependencies: [] as MockTaskDependency[],
  labels: [
    {id: 'lbl_bug', workspaceId: 'w_acme', name: 'bug', color: 'danger', createdAt: new Date(Date.now() - 86_400_000).toISOString()},
    {id: 'lbl_feature', workspaceId: 'w_acme', name: 'feature', color: 'info', createdAt: new Date(Date.now() - 86_400_000).toISOString()},
  ] as MockWorkspaceLabel[],
  savedViews: [] as MockSavedView[],
  notifications: buildInitialNotifications(seed),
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

/** The shared `Project` shape of a mock row, with members from the project-member table. */
export function toProject(row: MockProject): Project {
  // Parsing strips the mock-only `workspaceId`.
  return Project.parse({
    ...row,
    visibility: row.visibility ?? 'workspace',
    memberIds: db.projectMembers.filter((m) => m.projectId === row.id).map((m) => m.userId),
  });
}
