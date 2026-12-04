import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {All, Controller, HttpException, Req, Res} from '@nestjs/common';
import {
  type ApiErrorBody,
  CreateCommentRequest,
  CreateTaskRequest,
  TaskListQuery,
  UpdateTaskRequest,
} from '@oxygen-pm/shared';
import type {Request, Response} from 'express';
import {z} from 'zod';
import {TokensService} from '../tokens/tokens.service';
import {WorkspaceToolsService} from './workspace-tools.service';

function hasNullByte(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('\0');
  if (Array.isArray(value)) return value.some(hasNullByte);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).some(hasNullByte);
  }
  return false;
}

async function runTool(args: unknown, fn: () => Promise<unknown>) {
  if (hasNullByte(args)) {
    return {isError: true, content: [{type: 'text' as const, text: JSON.stringify({code: 'invalid_request'})}]};
  }
  try {
    const data = await fn();
    return {content: [{type: 'text' as const, text: JSON.stringify(data)}]};
  } catch (err) {
    const payload = err instanceof HttpException ? err.getResponse() : {code: 'internal_error'};
    return {isError: true, content: [{type: 'text' as const, text: JSON.stringify(payload)}]};
  }
}

@Controller('mcp')
export class McpController {
  constructor(
    private readonly tokensService: TokensService,
    private readonly tools: WorkspaceToolsService,
  ) {}

  private createServer(userId: string): McpServer {
    const server = new McpServer({name: 'oxygen-mcp', version: '0.1.0'});
    const wsSlug = z.string().min(1);

    server.tool(
      'list_projects',
      'List projects in a workspace',
      {workspaceSlug: wsSlug},
      (args) => runTool(args, () => this.tools.listProjects(userId, args.workspaceSlug)),
    );

    server.tool(
      'list_tasks',
      'List tasks in a workspace with optional filters',
      {
        workspaceSlug: wsSlug,
        project: TaskListQuery.shape.project,
        status: TaskListQuery.shape.status,
        assignee: TaskListQuery.shape.assignee,
        priority: TaskListQuery.shape.priority,
        limit: TaskListQuery.shape.limit,
      },
      (args) => {
        const {workspaceSlug, ...filters} = args;
        return runTool(args, () => this.tools.listTasks(userId, workspaceSlug, filters));
      },
    );

    server.tool(
      'get_task',
      'Get task details, comments, and activity',
      {workspaceSlug: wsSlug, key: z.string().min(1)},
      (args) => runTool(args, () => this.tools.getTask(userId, args.workspaceSlug, args.key)),
    );

    server.tool(
      'search',
      'Search tasks in a workspace by title or key',
      {workspaceSlug: wsSlug, query: z.string().trim().min(1)},
      (args) => runTool(args, () => this.tools.search(userId, args.workspaceSlug, args.query)),
    );

    server.tool(
      'create_task',
      'Create a new task in a project',
      {
        workspaceSlug: wsSlug,
        projectId: CreateTaskRequest.shape.projectId,
        title: CreateTaskRequest.shape.title,
        priority: CreateTaskRequest.shape.priority.optional(),
        assigneeId: CreateTaskRequest.shape.assigneeId.optional(),
      },
      (args) => {
        const {workspaceSlug, ...input} = args;
        return runTool(args, () => this.tools.createTask(userId, workspaceSlug, input, true));
      },
    );

    server.tool(
      'update_task',
      'Update fields on an existing task',
      {
        workspaceSlug: wsSlug,
        key: z.string().min(1),
        title: UpdateTaskRequest.shape.title,
        description: UpdateTaskRequest.shape.description,
        statusId: UpdateTaskRequest.shape.statusId,
        priority: UpdateTaskRequest.shape.priority,
        assigneeId: UpdateTaskRequest.shape.assigneeId,
        dueDate: UpdateTaskRequest.shape.dueDate,
      },
      (args) => {
        const {workspaceSlug, key, ...input} = args;
        return runTool(args, () => this.tools.updateTask(userId, workspaceSlug, key, input, true));
      },
    );

    server.tool(
      'assign',
      'Assign or unassign a task',
      {
        workspaceSlug: wsSlug,
        key: z.string().min(1),
        assigneeId: z.string().nullable(),
      },
      (args) => runTool(args, () => this.tools.assignTask(userId, args.workspaceSlug, args.key, args.assigneeId, true)),
    );

    server.tool(
      'comment',
      'Add a comment to a task',
      {
        workspaceSlug: wsSlug,
        key: z.string().min(1),
        body: CreateCommentRequest.shape.body,
      },
      (args) => runTool(args, () => this.tools.commentTask(userId, args.workspaceSlug, args.key, args.body, true)),
    );

    return server;
  }

  @All()
  async handleMcp(@Req() req: Request, @Res() res: Response) {
    const userId = await this.tokensService.authenticateBearer(req.headers.authorization);
    if (!userId) {
      res.status(401).json({code: 'unauthenticated'} satisfies ApiErrorBody);
      return;
    }

    const server = this.createServer(userId);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({code: 'internal_error'} satisfies ApiErrorBody);
      }
    }
  }
}
