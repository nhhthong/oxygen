import {describe, expect, it} from 'vitest';
import {CreateProjectRequest, Project, ProjectSummary} from './project';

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
  });

  it('rejects a lowercase key, an unknown colour and a timestamp as date', () => {
    expect(Project.safeParse({...project, key: 'oxy'}).success).toBe(false);
    expect(Project.safeParse({...project, color: 'black'}).success).toBe(false);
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
  });
  it('rejects a bad key or an empty name', () => {
    for (const key of ['dsn', 'D', '1AB', 'D-S', 'ABCDEFGHIJK']) {
      expect(CreateProjectRequest.safeParse({name: 'Design', key}).success).toBe(false);
    }
    expect(CreateProjectRequest.safeParse({name: '   ', key: 'DSN'}).success).toBe(false);
  });
});
