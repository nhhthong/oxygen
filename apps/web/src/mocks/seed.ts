import {faker} from '@faker-js/faker/locale/en';
import {DEFAULT_TASK_STATUSES, type Task, type TaskActivity, type TaskComment, type TaskPriority, type Workspace} from '@oxygen-pm/shared';
import type {MockMembership, MockProject, MockProjectMember, MockUser} from './db';

const SEED = 20261203;
const DAY = 86_400_000;
export const SEED_PASSWORD = 'oxygen-demo';
const LABELS = ['bug', 'feature', 'design', 'docs', 'infra'];
const PRIORITIES: TaskPriority[] = ['none', 'low', 'medium', 'high', 'urgent'];

export type Seed = {
  users: MockUser[];
  workspaces: Workspace[];
  memberships: MockMembership[];
  projects: MockProject[];
  projectMembers: MockProjectMember[];
  tasks: Task[];
  comments: TaskComment[];
  activity: TaskActivity[];
};

const dateOnly = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The fixed demo data set: 1 workspace, 8 people, 4 projects, 120 tasks with comments and activity.
 * Same seed, same data; dates are offsets from `today` so due dates stay near the present.
 */
export function buildSeed(today: Date): Seed {
  faker.seed(SEED);
  const now = today.getTime();
  const ago = (days: number) => new Date(now - days * DAY).toISOString();

  const users: MockUser[] = [
    {id: 'u_ada', name: 'Ada Lovelace', email: 'ada@oxygen.dev', password: SEED_PASSWORD},
    ...Array.from({length: 7}, (_, i) => {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      return {
        id: `u_p${i + 1}`,
        name: `${firstName} ${lastName}`,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@oxygen.dev`.replace(/[^a-z0-9.@]/g, ''),
        password: SEED_PASSWORD,
      };
    }),
  ];
  const workspaces: Workspace[] = [{id: 'w_acme', slug: 'acme', name: 'Acme'}];
  const memberships: MockMembership[] = users.map((u, i) => ({
    userId: u.id,
    workspaceId: 'w_acme',
    role: i === 0 ? 'owner' : i === 1 ? 'admin' : 'member',
  }));
  // Fixed so every status shows up; lead, members, description and dates are drawn after the tasks,
  // which keeps the task sequence independent of them.
  const projects: MockProject[] = (
    [
      {id: 'p_oxy', key: 'OXY', name: 'Oxygen Web', status: 'active', color: 'blue'},
      {id: 'p_mob', key: 'MOB', name: 'Mobile App', status: 'active', color: 'purple'},
      {id: 'p_api', key: 'API', name: 'Public API', status: 'paused', color: 'orange'},
      {id: 'p_gs', key: 'GS', name: 'Getting started', status: 'completed', color: 'green'},
    ] as const
  ).map((p) => ({...p, workspaceId: 'w_acme', statuses: [...DEFAULT_TASK_STATUSES], description: '', leadId: null, startDate: null, endDate: null}));

  const tasks: Task[] = [];
  const comments: TaskComment[] = [];
  const activity: TaskActivity[] = [];
  const counters = new Map<string, number>();
  for (let i = 1; i <= 120; i++) {
    const project = faker.helpers.arrayElement(projects);
    const number = (counters.get(project.id) ?? 0) + 1;
    counters.set(project.id, number);
    const id = `t_${i}`;
    const creator = faker.helpers.arrayElement(users);
    const createdDaysAgo = faker.number.int({min: 5, max: 60});
    const drawnStatus = faker.helpers.arrayElement(DEFAULT_TASK_STATUSES);
    const doneStatus = DEFAULT_TASK_STATUSES.find((s) => s.category === 'done')!;
    tasks.push({
      id,
      key: `${project.key}-${number}`,
      projectId: project.id,
      title: capitalize(`${faker.hacker.verb()} the ${faker.hacker.adjective()} ${faker.hacker.noun()}`),
      description: faker.lorem.paragraph(),
      status: project.status === 'completed' ? doneStatus : drawnStatus,
      priority: faker.helpers.arrayElement(PRIORITIES),
      assigneeId: faker.datatype.boolean(0.9) ? faker.helpers.arrayElement(users).id : null,
      dueDate: faker.datatype.boolean(0.8) ? dateOnly(now + faker.number.int({min: -10, max: 30}) * DAY) : null,
      labels: faker.helpers.arrayElements(LABELS, {min: 0, max: 2}),
      creatorId: creator.id,
      createdAt: ago(createdDaysAgo),
      updatedAt: ago(faker.number.int({min: 0, max: createdDaysAgo})),
    });
    activity.push({id: `a_${id}_0`, taskId: id, actorId: creator.id, type: 'created', viaAgent: false, createdAt: ago(createdDaysAgo)});
    const commentCount = faker.number.int({min: 0, max: 3});
    for (let c = 1; c <= commentCount; c++) {
      const author = faker.helpers.arrayElement(users);
      const createdAt = ago(createdDaysAgo - c);
      const viaAgent = faker.datatype.boolean(0.1);
      comments.push({id: `c_${id}_${c}`, taskId: id, authorId: author.id, body: faker.lorem.sentences({min: 1, max: 3}), createdAt});
      activity.push({id: `a_${id}_${c}`, taskId: id, actorId: author.id, type: 'commented', viaAgent, createdAt});
    }
  }
  const projectMembers: MockProjectMember[] = [];
  for (const project of projects) {
    const members = faker.helpers.arrayElements(users, {min: 3, max: 6});
    for (const member of members) projectMembers.push({projectId: project.id, userId: member.id});
    project.leadId = members[0]!.id;
    project.description = faker.lorem.sentence();
    project.startDate = dateOnly(now - faker.number.int({min: 30, max: 120}) * DAY);
    project.endDate = dateOnly(now + faker.number.int({min: 14, max: 120}) * DAY);
  }
  return {users, workspaces, memberships, projects, projectMembers, tasks, comments, activity};
}
