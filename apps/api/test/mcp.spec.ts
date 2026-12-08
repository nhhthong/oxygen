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

  it('T-73 enforces D-13 private-project isolation across all MCP tools (Owner + ProjectMember vs non-member Admin/Member)', async () => {
    const owner = await signup('McpOwner', 'mcp-priv-owner@oxygen.dev');
    const admin = await signup('McpAdmin', 'mcp-priv-admin@oxygen.dev');
    const member = await signup('McpMember', 'mcp-priv-member@oxygen.dev');
    const invited = await signup('McpInvited', 'mcp-priv-invited@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'PrivMcp', slug: 'privmcp'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId, userId: admin.id, role: 'admin'},
        {workspaceId, userId: member.id, role: 'member'},
        {workspaceId, userId: invited.id, role: 'member'},
      ],
    });

    const privProj = await request(app.getHttpServer())
      .post('/api/workspaces/privmcp/projects')
      .set('Cookie', owner.cookie)
      .send({name: 'Vault', key: 'VLT', visibility: 'private'})
      .expect(201);
    const privProjectId = privProj.body.id as string;
    await request(app.getHttpServer())
      .post('/api/workspaces/privmcp/projects/VLT/members')
      .set('Cookie', owner.cookie)
      .send({userId: invited.id})
      .expect(201);
    const privTask = await request(app.getHttpServer())
      .post('/api/workspaces/privmcp/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: privProjectId, title: 'Confidential roadmap'})
      .expect(201);
    const privKey = privTask.body.key as string;

    const connectMcp = async (cookie: string) => {
      const tokRes = await request(app.getHttpServer())
        .post('/api/tokens')
        .set('Cookie', cookie)
        .send({name: 'Agent'})
        .expect(201);
      const client = new Client({name: 'priv-client', version: '1.0.0'});
      const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
        requestInit: {headers: {Authorization: `Bearer ${tokRes.body.secret}`}},
      });
      await client.connect(transport);
      return {client, transport};
    };

    const parseText = (res: Awaited<ReturnType<Client['callTool']>>) => {
      const content = res.content as {type: string; text: string}[];
      return JSON.parse(content[0]!.text);
    };

    // Non-member Admin & Member cannot see or mutate private project via MCP
    for (const user of [admin, member]) {
      const {client, transport} = await connectMcp(user.cookie);
      try {
        const projs = parseText(await client.callTool({name: 'list_projects', arguments: {workspaceSlug: 'privmcp'}}));
        expect(projs.projects.map((p: {key: string}) => p.key)).toEqual(['GS']);

        const tasks = parseText(await client.callTool({name: 'list_tasks', arguments: {workspaceSlug: 'privmcp'}}));
        expect(tasks.tasks).toEqual([]);

        const searched = parseText(
          await client.callTool({name: 'search', arguments: {workspaceSlug: 'privmcp', query: 'Confidential'}}),
        );
        expect(searched.tasks).toEqual([]);

        const got = await client.callTool({name: 'get_task', arguments: {workspaceSlug: 'privmcp', key: privKey}});
        expect(got.isError).toBe(true);
        expect(parseText(got)).toEqual({code: 'task_not_found'});

        const created = await client.callTool({
          name: 'create_task',
          arguments: {workspaceSlug: 'privmcp', projectId: privProjectId, title: 'Sneaky'},
        });
        expect(created.isError).toBe(true);
        expect(parseText(created)).toEqual({code: 'project_not_found'});

        const updated = await client.callTool({
          name: 'update_task',
          arguments: {workspaceSlug: 'privmcp', key: privKey, title: 'Hijacked'},
        });
        expect(updated.isError).toBe(true);
        expect(parseText(updated)).toEqual({code: 'task_not_found'});

        const assigned = await client.callTool({
          name: 'assign',
          arguments: {workspaceSlug: 'privmcp', key: privKey, assigneeId: user.id},
        });
        expect(assigned.isError).toBe(true);
        expect(parseText(assigned)).toEqual({code: 'task_not_found'});

        const commented = await client.callTool({
          name: 'comment',
          arguments: {workspaceSlug: 'privmcp', key: privKey, body: 'Leak?'},
        });
        expect(commented.isError).toBe(true);
        expect(parseText(commented)).toEqual({code: 'task_not_found'});
      } finally {
        await transport.close();
      }
    }

    // Owner and explicit ProjectMember see and mutate the private project via MCP
    for (const user of [owner, invited]) {
      const {client, transport} = await connectMcp(user.cookie);
      try {
        const projs = parseText(await client.callTool({name: 'list_projects', arguments: {workspaceSlug: 'privmcp'}}));
        expect(projs.projects.map((p: {key: string}) => p.key).sort()).toEqual(['GS', 'VLT']);

        const got = await client.callTool({name: 'get_task', arguments: {workspaceSlug: 'privmcp', key: privKey}});
        expect(got.isError).toBeFalsy();

        const commented = await client.callTool({
          name: 'comment',
          arguments: {workspaceSlug: 'privmcp', key: privKey, body: `Note from ${user.id}`},
        });
        expect(commented.isError).toBeFalsy();
      } finally {
        await transport.close();
      }
    }
  });
});
