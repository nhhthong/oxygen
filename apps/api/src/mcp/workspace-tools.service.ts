import {ForbiddenException, Injectable, NotFoundException} from '@nestjs/common';
import {type ApiErrorBody, type TaskPriority, WORKSPACE_WRITERS} from '@oxygen-pm/shared';
import {PrismaService} from '../prisma/prisma.service';
import {ProjectsService} from '../projects/projects.service';
import {TasksService} from '../tasks/tasks.service';

@Injectable()
export class WorkspaceToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly tasksService: TasksService,
  ) {}

  private async resolveWorkspaceId(userId: string, workspaceSlug: string, requireWrite = false): Promise<string> {
    if (!workspaceSlug || workspaceSlug.includes('\0')) {
      throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
    }
    const membership = await this.prisma.workspaceMember.findFirst({
      where: {userId, workspace: {slug: workspaceSlug}},
      select: {workspaceId: true, role: true},
    });
    if (!membership) {
      throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
    }
    if (requireWrite && !(WORKSPACE_WRITERS as readonly string[]).includes(membership.role)) {
      throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
    }
    return membership.workspaceId;
  }

  async listProjects(userId: string, workspaceSlug: string) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug);
    return this.projectsService.listProjects(workspaceId);
  }

  async listTasks(
    userId: string,
    workspaceSlug: string,
    filters: {
      project?: string;
      status?: 'open' | 'all';
      assignee?: string;
      priority?: TaskPriority;
      limit?: number;
    } = {},
  ) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug);
    return this.tasksService.listTasks(workspaceId, userId, filters);
  }

  async getTask(userId: string, workspaceSlug: string, key: string) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug);
    return this.tasksService.getTaskDetail(workspaceId, key);
  }

  async search(userId: string, workspaceSlug: string, query: string) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug);
    return this.tasksService.listTasks(workspaceId, userId, {search: query, limit: 50});
  }

  async createTask(
    userId: string,
    workspaceSlug: string,
    input: {projectId: string; title: string; priority?: TaskPriority; assigneeId?: string | null},
    viaAgent = true,
  ) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug, true);
    return this.tasksService.createTask(
      workspaceId,
      userId,
      {
        projectId: input.projectId,
        title: input.title,
        priority: input.priority ?? 'none',
        assigneeId: input.assigneeId ?? null,
      },
      viaAgent,
    );
  }

  async updateTask(
    userId: string,
    workspaceSlug: string,
    key: string,
    input: {
      title?: string;
      description?: string;
      statusId?: string;
      priority?: TaskPriority;
      assigneeId?: string | null;
      dueDate?: string | null;
    },
    viaAgent = true,
  ) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug, true);
    return this.tasksService.updateTask(workspaceId, key, userId, input, viaAgent);
  }

  async assignTask(userId: string, workspaceSlug: string, key: string, assigneeId: string | null, viaAgent = true) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug, true);
    return this.tasksService.updateTask(workspaceId, key, userId, {assigneeId}, viaAgent);
  }

  async commentTask(userId: string, workspaceSlug: string, key: string, body: string, viaAgent = true) {
    const workspaceId = await this.resolveWorkspaceId(userId, workspaceSlug, true);
    return this.tasksService.addComment(workspaceId, key, userId, body, viaAgent);
  }
}
