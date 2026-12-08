import {Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards} from '@nestjs/common';
import {
  BulkUpdateTasksRequest,
  CreateCommentRequest,
  CreateTaskDependencyRequest,
  CreateTaskRequest,
  TaskListQuery,
  UpdateCommentRequest,
  UpdateTaskRequest,
  WORKSPACE_WRITERS,
} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {RequireWorkspaceRoles, WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {TasksService} from './tasks.service';

@Controller('api/workspaces/:slug/tasks')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  createTask(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(CreateTaskRequest)) body: CreateTaskRequest,
  ) {
    return this.tasksService.createTask(req.workspace.id, req.user.id, req.workspaceRole, body);
  }

  @Patch()
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  bulkUpdate(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(BulkUpdateTasksRequest)) body: BulkUpdateTasksRequest,
  ) {
    return this.tasksService.bulkUpdate(req.workspace.id, req.user.id, req.workspaceRole, body);
  }

  @Get()
  listTasks(
    @Req() req: WorkspaceRequest,
    @Query(new ZodValidationPipe(TaskListQuery)) query: TaskListQuery,
  ) {
    return this.tasksService.listTasks(req.workspace.id, req.user.id, req.workspaceRole, query);
  }

  @Get(':key')
  getTaskDetail(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.tasksService.getTaskDetail(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Patch(':key')
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  updateTask(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(UpdateTaskRequest)) body: UpdateTaskRequest,
  ) {
    return this.tasksService.updateTask(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Post(':key/comments')
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  addComment(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(CreateCommentRequest)) body: CreateCommentRequest,
  ) {
    return this.tasksService.addComment(req.workspace.id, key, req.user.id, req.workspaceRole, body.body);
  }

  @Patch(':key/comments/:commentId')
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  updateComment(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('commentId') commentId: string,
    @Body(new ZodValidationPipe(UpdateCommentRequest)) body: UpdateCommentRequest,
  ) {
    return this.tasksService.updateComment(req.workspace.id, key, commentId, req.user.id, req.workspaceRole, body.body);
  }

  @Delete(':key/comments/:commentId')
  @HttpCode(204)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  deleteComment(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('commentId') commentId: string,
  ): Promise<void> {
    return this.tasksService.deleteComment(req.workspace.id, key, commentId, req.user.id, req.workspaceRole);
  }

  @Post(':key/watch')
  @HttpCode(200)
  watchTask(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.tasksService.watchTask(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Delete(':key/watch')
  @HttpCode(200)
  unwatchTask(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.tasksService.unwatchTask(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Post(':key/dependencies')
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  addDependency(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(CreateTaskDependencyRequest)) body: CreateTaskDependencyRequest,
  ) {
    return this.tasksService.addDependency(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Delete(':key/dependencies/:depId')
  @HttpCode(204)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  deleteDependency(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('depId') depId: string,
  ): Promise<void> {
    return this.tasksService.deleteDependency(req.workspace.id, key, depId, req.user.id, req.workspaceRole);
  }

  @Delete(':key')
  @HttpCode(204)
  deleteTask(@Req() req: WorkspaceRequest, @Param('key') key: string): Promise<void> {
    return this.tasksService.deleteTask(req.workspace.id, key, req.user.id, req.workspaceRole);
  }
}
