import {Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards} from '@nestjs/common';
import {
  BulkUpdateTasksRequest,
  CreateCommentRequest,
  CreateTaskRequest,
  TaskListQuery,
  UpdateTaskRequest,
} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {TasksService} from './tasks.service';

@Controller('api/workspaces/:slug/tasks')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @HttpCode(201)
  createTask(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(CreateTaskRequest)) body: CreateTaskRequest,
  ) {
    return this.tasksService.createTask(req.workspace.id, req.user.id, body);
  }

  @Patch()
  bulkUpdate(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(BulkUpdateTasksRequest)) body: BulkUpdateTasksRequest,
  ) {
    return this.tasksService.bulkUpdate(req.workspace.id, req.user.id, body);
  }

  @Get()
  listTasks(
    @Req() req: WorkspaceRequest,
    @Query(new ZodValidationPipe(TaskListQuery)) query: TaskListQuery,
  ) {
    return this.tasksService.listTasks(req.workspace.id, req.user.id, query);
  }

  @Get(':key')
  getTaskDetail(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.tasksService.getTaskDetail(req.workspace.id, key);
  }

  @Patch(':key')
  updateTask(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(UpdateTaskRequest)) body: UpdateTaskRequest,
  ) {
    return this.tasksService.updateTask(req.workspace.id, key, req.user.id, body);
  }

  @Post(':key/comments')
  @HttpCode(201)
  addComment(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(CreateCommentRequest)) body: CreateCommentRequest,
  ) {
    return this.tasksService.addComment(req.workspace.id, key, req.user.id, body.body);
  }

  @Delete(':key')
  @HttpCode(204)
  deleteTask(@Req() req: WorkspaceRequest, @Param('key') key: string): Promise<void> {
    return this.tasksService.deleteTask(req.workspace.id, key, req.user.id, req.workspaceRole);
  }
}
