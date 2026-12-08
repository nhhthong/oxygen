import {describe, expect, it} from 'vitest';
import {
  AddProjectMemberRequest,
  canAccessProject,
  CreateProjectRequest,
  Project,
  ProjectMemberList,
  ProjectSummary,
  UpdateProjectRequest,
} from './project';

const project = {
  id: 'p_oxy',
  key: 'OXY',
  name: 'Oxygen Web',
  status: 'active',
  color: 'blue',
  description: '',
  leadId: 'u_ada',
  memberIds: ['u_ada'],
  startDate: '2026-10-01',
  endDate: null,
};

describe('Project', () => {
  it('accepts a full project', () => {
    expect(Project.parse(project)).toEqual(project);
    expect(Project.parse({...project, visibility: 'private'})).toEqual({...project, visibility: 'private'});
  });

  it('rejects a lowercase key, an unknown colour and a timestamp as date', () => {
    expect(Project.safeParse({...project, key: 'oxy'}).success).toBe(false);
    expect(Project.safeParse({...project, color: 'black'}).success).toBe(false);
    expect(Project.safeParse({...project, visibility: 'public'}).success).toBe(false);
    expect(Project.safeParse({...project, endDate: '2026-12-01T00:00:00Z'}).success).toBe(false);
  });
});

describe('ProjectSummary', () => {
  it('keeps progress a whole percent', () => {
    expect(ProjectSummary.safeParse({...project, progress: 50, openTasks: 3}).success).toBe(true);
    expect(ProjectSummary.safeParse({...project, progress: 50.5, openTasks: 3}).success).toBe(false);
    expect(ProjectSummary.safeParse({...project, progress: 101, openTasks: 3}).success).toBe(false);
  });
});

describe('CreateProjectRequest', () => {
  it('trims the name and defaults the description', () => {
    expect(CreateProjectRequest.parse({name: '  Design ', key: 'DSN'})).toEqual({name: 'Design', key: 'DSN', description: ''});
    expect(CreateProjectRequest.parse({name: 'Secret', key: 'SEC', visibility: 'private'})).toEqual({
      name: 'Secret',
      key: 'SEC',
      description: '',
      visibility: 'private',
    });
  });
  it('rejects a bad key or an empty name', () => {
    for (const key of ['dsn', 'D', '1AB', 'D-S', 'ABCDEFGHIJK']) {
      expect(CreateProjectRequest.safeParse({name: 'Design', key}).success).toBe(false);
    }
    expect(CreateProjectRequest.safeParse({name: '   ', key: 'DSN'}).success).toBe(false);
  });
});

describe('canAccessProject (D-13)', () => {
  it('allows any workspace role for workspace or undefined visibility', () => {
    for (const role of ['owner', 'admin', 'member', 'guest'] as const) {
      expect(canAccessProject('workspace', role, false)).toBe(true);
      expect(canAccessProject(undefined, role, false)).toBe(true);
    }
  });

  it('grants implicit access to private projects only for Workspace Owners; others require membership', () => {
    expect(canAccessProject('private', 'owner', false)).toBe(true);
    expect(canAccessProject('private', 'owner', true)).toBe(true);
    for (const role of ['admin', 'member', 'guest'] as const) {
      expect(canAccessProject('private', role, false)).toBe(false);
      expect(canAccessProject('private', role, true)).toBe(true);
    }
  });
});

describe('ProjectMember schemas', () => {
  it('validates ProjectMemberList, AddProjectMemberRequest, and UpdateProjectRequest visibility', () => {
    expect(
      ProjectMemberList.parse({
        members: [{userId: 'u_1', name: 'Ada', email: 'ada@oxygen.dev', avatarUrl: null, workspaceRole: 'owner'}],
      }).members,
    ).toHaveLength(1);
    expect(AddProjectMemberRequest.safeParse({userId: 'u_1'}).success).toBe(true);
    expect(AddProjectMemberRequest.safeParse({userId: ''}).success).toBe(false);
    expect(UpdateProjectRequest.safeParse({visibility: 'private'}).success).toBe(true);
    expect(UpdateProjectRequest.safeParse({visibility: 'invalid'}).success).toBe(false);
  });
});
