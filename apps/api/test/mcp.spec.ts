import 'reflect-metadata';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {ApiTokenList, CreateApiTokenResponse, TaskDetail} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-41 personal API tokens and Streamable HTTP MCP server', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
    await prisma.apiToken.deleteMany();
    await prisma.taskAttachment.deleteMany();
    await prisma.taskActivity.deleteMany();
    await prisma.taskComment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.taskStatus.deleteMany();
    await prisma.projectMember.deleteMany();
    await prisma.project.deleteMany();
    await prisma.workspaceMember.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    await app.listen(0);
    const addr = app.getHttpServer().address() as {port: number};
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('manages /api/tokens CRUD and executes all 8 MCP tools over Streamable HTTP with viaAgent=true', async () => {
    const owner = await signup('Owner', 'mcp-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'mcp-outsider@oxygen.dev');

    await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'McpWs', slug: 'mcpws'})
      .expect(201);

    // Token CRUD
    const tokRes = await request(app.getHttpServer())
      .post('/api/tokens')
      .set('Cookie', owner.cookie)
      .send({name: 'CI Agent'})
      .expect(201);
    const createdTok = CreateApiTokenResponse.parse(tokRes.body);
    expect(createdTok.secret.startsWith('oxy_')).toBe(true);

    const listTokRes = await request(app.getHttpServer())
      .get('/api/tokens')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(ApiTokenList.parse(listTokRes.body).tokens).toHaveLength(1);

    // Outsider cannot revoke owner's token
    await request(app.getHttpServer())
      .delete(`/api/tokens/${createdTok.token.id}`)
      .set('Cookie', outsider.cookie)
      .expect(404);

    // Unauthenticated /mcp -> 401
    await request(app.getHttpServer()).post('/mcp').send({}).expect(401);

    // Connect MCP client with owner's Bearer token
    const client = new Client({name: 'test-client', version: '1.0.0'});
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {headers: {Authorization: `Bearer ${createdTok.secret}`}},
    });
    await client.connect(transport);

    const toolsList = await client.listTools();
    expect(toolsList.tools.map((t) => t.name).sort()).toEqual([
      'assign',
      'comment',
      'create_task',
      'get_task',
      'list_projects',
      'list_tasks',
      'search',
      'update_task',
    ]);

    const parseText = (res: Awaited<ReturnType<typeof client.callTool>>) => {
      const content = res.content as {type: string; text: string}[];
      return JSON.parse(content[0]!.text);
    };

    const projData = parseText(await client.callTool({name: 'list_projects', arguments: {workspaceSlug: 'mcpws'}}));
    const projectId = projData.projects[0].id as string;

    const createdTask = parseText(
      await client.callTool({
        name: 'create_task',
        arguments: {workspaceSlug: 'mcpws', projectId, title: 'Agent task', priority: 'high'},
      }),
    );
    expect(createdTask.key).toBe('GS-1');

    const listed = parseText(
      await client.callTool({name: 'list_tasks', arguments: {workspaceSlug: 'mcpws', status: 'open'}}),
    );
    expect(listed.tasks).toHaveLength(1);

    const searched = parseText(
      await client.callTool({name: 'search', arguments: {workspaceSlug: 'mcpws', query: 'Agent'}}),
    );
    expect(searched.tasks).toHaveLength(1);

    await client.callTool({
      name: 'update_task',
      arguments: {workspaceSlug: 'mcpws', key: 'GS-1', statusId: 'in_progress', description: 'By MCP'},
    });
    await client.callTool({
      name: 'assign',
      arguments: {workspaceSlug: 'mcpws', key: 'GS-1', assigneeId: owner.id},
    });
    await client.callTool({
      name: 'comment',
      arguments: {workspaceSlug: 'mcpws', key: 'GS-1', body: 'Comment via MCP'},
    });

    const got = TaskDetail.parse(
      parseText(await client.callTool({name: 'get_task', arguments: {workspaceSlug: 'mcpws', key: 'GS-1'}})),
    );
    expect(got.task.assigneeId).toBe(owner.id);
    expect(got.comments).toHaveLength(1);
    expect(got.activity.map((a) => a.type)).toEqual([
      'created',
      'status_changed',
      'assigned',
      'commented',
    ]);
    expect(got.activity.every((a) => a.viaAgent === true)).toBe(true);

    // Null byte in tool input returns clean invalid_request without leaking server paths
    const nullByteRes = await client.callTool({
      name: 'create_task',
      arguments: {workspaceSlug: 'mcpws', projectId, title: 'bad\0title'},
    });
    expect(nullByteRes.isError).toBe(true);
    expect(parseText(nullByteRes)).toEqual({code: 'invalid_request'});

    await transport.close();

    // Outsider's token cannot access mcpws
    const outTokRes = await request(app.getHttpServer())
      .post('/api/tokens')
      .set('Cookie', outsider.cookie)
      .send({name: 'Outsider'})
      .expect(201);
    const outClient = new Client({name: 'out-client', version: '1.0.0'});
    const outTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {headers: {Authorization: `Bearer ${outTokRes.body.secret}`}},
    });
    await outClient.connect(outTransport);
    const denied = await outClient.callTool({name: 'list_projects', arguments: {workspaceSlug: 'mcpws'}});
    expect(denied.isError).toBe(true);
    await outTransport.close();

    // T-56: Guest token retains read tools, gets forbidden on write tools
    const guest = await signup('Guest', 'mcp-guest@oxygen.dev');
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'mcpws'}});
    await prisma.workspaceMember.create({data: {workspaceId: ws.id, userId: guest.id, role: 'guest'}});
    const guestTokRes = await request(app.getHttpServer())
      .post('/api/tokens')
      .set('Cookie', guest.cookie)
      .send({name: 'Guest Agent'})
      .expect(201);
    const guestClient = new Client({name: 'guest-client', version: '1.0.0'});
    const guestTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {headers: {Authorization: `Bearer ${guestTokRes.body.secret}`}},
    });
    await guestClient.connect(guestTransport);
    for (const [name, args] of [
      ['list_projects', {workspaceSlug: 'mcpws'}],
      ['list_tasks', {workspaceSlug: 'mcpws'}],
      ['get_task', {workspaceSlug: 'mcpws', key: 'GS-1'}],
      ['search', {workspaceSlug: 'mcpws', query: 'Agent'}],
    ] as const) {
      const res = await guestClient.callTool({name, arguments: args});
      expect(res.isError).toBeFalsy();
    }
    for (const [name, args] of [
      ['create_task', {workspaceSlug: 'mcpws', projectId, title: 'Blocked'}],
      ['update_task', {workspaceSlug: 'mcpws', key: 'GS-1', title: 'Blocked'}],
      ['assign', {workspaceSlug: 'mcpws', key: 'GS-1', assigneeId: null}],
      ['comment', {workspaceSlug: 'mcpws', key: 'GS-1', body: 'Blocked'}],
    ] as const) {
      const res = await guestClient.callTool({name, arguments: args});
      expect(res.isError).toBe(true);
      expect(parseText(res)).toEqual({code: 'forbidden'});
    }
    await guestTransport.close();

    // Revoke owner token -> /mcp rejects with 401
    await request(app.getHttpServer())
      .delete(`/api/tokens/${createdTok.token.id}`)
      .set('Cookie', owner.cookie)
      .expect(204);
    await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${createdTok.secret}`)
      .send({})
      .expect(401);
  });
});
