import 'reflect-metadata';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {ConversationDetail, ConversationList} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-43 in-app AI assistant chat backed by MCP toolset', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mockServer: http.Server;
  let mockBaseUrl: string;
  let anthropicTurn = 0;
  let openAiTurn = 0;
  let projectIdForMock = '';
  let createdTaskKeyForMock = '';

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
    await prisma.chatMessage.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.taskActivity.deleteMany();
    await prisma.taskComment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.taskStatus.deleteMany();
    await prisma.workspaceLlmKey.deleteMany();
    await prisma.workspaceMember.deleteMany();
    await prisma.projectMember.deleteMany();
    await prisma.project.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
  }

  beforeAll(async () => {
    mockServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<string, unknown>;
        res.setHeader('content-type', 'application/json');

        if (req.url === '/v1/messages') {
          anthropicTurn += 1;
          if (anthropicTurn === 1) {
            res.end(
              JSON.stringify({
                stop_reason: 'tool_use',
                content: [
                  {type: 'tool_use', id: 'tu_1', name: 'list_projects', input: {}},
                  {
                    type: 'tool_use',
                    id: 'tu_2',
                    name: 'create_task',
                    input: {projectId: projectIdForMock, title: 'AI created task', priority: 'high'},
                  },
                ],
              }),
            );
            return;
          }
          const messages = (body.messages as Array<{role: string; content: unknown}>) ?? [];
          const toolResults = messages.find((m) => m.role === 'user' && Array.isArray(m.content));
          expect(toolResults).toBeTruthy();
          res.end(
            JSON.stringify({
              stop_reason: 'end_turn',
              content: [{type: 'text', text: 'Created AI task!'}],
            }),
          );
          return;
        }

        if (req.url === '/chat/completions') {
          openAiTurn += 1;
          if (openAiTurn === 1) {
            res.end(
              JSON.stringify({
                choices: [
                  {
                    message: {
                      role: 'assistant',
                      content: null,
                      tool_calls: [
                        {
                          id: 'call_1',
                          type: 'function',
                          function: {
                            name: 'comment_task',
                            arguments: JSON.stringify({key: createdTaskKeyForMock, body: 'Commented via assistant'}),
                          },
                        },
                      ],
                    },
                  },
                ],
              }),
            );
            return;
          }
          res.end(
            JSON.stringify({
              choices: [{message: {role: 'assistant', content: 'Added comment to task.'}}],
            }),
          );
          return;
        }

        res.statusCode = 404;
        res.end(JSON.stringify({error: 'not_found'}));
      });
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = mockServer.address() as AddressInfo;
    mockBaseUrl = `http://127.0.0.1:${addr.port}`;
    process.env.ANTHROPIC_BASE_URL = mockBaseUrl;

    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    await app.init();
  });

  beforeEach(async () => {
    anthropicTurn = 0;
    openAiTurn = 0;
    await cleanup();
  });

  afterAll(async () => {
    delete process.env.ANTHROPIC_BASE_URL;
    await cleanup();
    await app.close();
    await new Promise<void>((resolve, reject) => {
      mockServer.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('persists conversations, runs Anthropic & OpenAI tool loops with viaAgent=true, and enforces 404', async () => {
    const owner = await signup('Owner', 'owner@example.com');
    const member = await signup('Member', 'member@example.com');
    const outsider = await signup('Outsider', 'outsider@example.com');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'Chat Space', slug: 'chat-space'})
      .expect(201);
    const workspaceId = wsRes.body.id as string;
    await prisma.workspaceMember.create({
      data: {workspaceId, userId: member.id, role: 'MEMBER'},
    });

    const project = await prisma.project.findFirstOrThrow({where: {workspaceId}});
    projectIdForMock = project.id;

    // 1. Missing LLM key returns 400
    const noKeyRes = await request(app.getHttpServer())
      .post('/api/workspaces/chat-space/conversations')
      .set('Cookie', owner.cookie)
      .send({text: 'List my projects'})
      .expect(400);
    expect(noKeyRes.body.code).toBe('llm_key_not_configured');

    // 2. Configure Anthropic key pointing to local mock server
    await request(app.getHttpServer())
      .put('/api/workspaces/chat-space/llm-key')
      .set('Cookie', owner.cookie)
      .send({provider: 'anthropic', apiKey: 'sk-ant-test-1234', baseUrl: mockBaseUrl})
      .expect(200);

    const createRes = await request(app.getHttpServer())
      .post('/api/workspaces/chat-space/conversations')
      .set('Cookie', owner.cookie)
      .send({text: 'Create an AI task for me'})
      .expect(201);

    const created = ConversationDetail.parse(createRes.body);
    expect(created.messages).toHaveLength(2);
    expect(created.messages[0]?.role).toBe('user');
    expect(created.messages[1]?.role).toBe('assistant');
    expect(created.messages[1]?.text).toBe('Created AI task!');

    const createdTask = await prisma.task.findFirstOrThrow({
      where: {projectId: project.id, title: 'AI created task'},
    });
    createdTaskKeyForMock = createdTask.key;

    const createActivity = await prisma.taskActivity.findFirstOrThrow({
      where: {taskId: createdTask.id, type: 'created'},
    });
    expect(createActivity.viaAgent).toBe(true);

    // 3. Switch to OpenAI-compatible provider and send follow-up message
    await request(app.getHttpServer())
      .put('/api/workspaces/chat-space/llm-key')
      .set('Cookie', owner.cookie)
      .send({provider: 'openai-compatible', apiKey: 'sk-custom-5678', baseUrl: mockBaseUrl})
      .expect(200);

    const msgRes = await request(app.getHttpServer())
      .post(`/api/workspaces/chat-space/conversations/${created.conversation.id}/messages`)
      .set('Cookie', owner.cookie)
      .send({text: 'Now comment on that task'})
      .expect(201);

    const updated = ConversationDetail.parse(msgRes.body);
    expect(updated.messages).toHaveLength(4);
    expect(updated.messages[3]?.text).toBe('Added comment to task.');

    const comment = await prisma.taskComment.findFirstOrThrow({where: {taskId: createdTask.id}});
    expect(comment.body).toBe('Commented via assistant');
    const commentActivity = await prisma.taskActivity.findFirstOrThrow({
      where: {taskId: createdTask.id, type: 'commented'},
    });
    expect(commentActivity.viaAgent).toBe(true);

    // 4. List and get conversation
    const listRes = await request(app.getHttpServer())
      .get('/api/workspaces/chat-space/conversations')
      .set('Cookie', owner.cookie)
      .expect(200);
    const list = ConversationList.parse(listRes.body);
    expect(list.conversations).toHaveLength(1);
    expect(list.conversations[0]?.id).toBe(created.conversation.id);

    await request(app.getHttpServer())
      .get(`/api/workspaces/chat-space/conversations/${created.conversation.id}`)
      .set('Cookie', owner.cookie)
      .expect(200);

    // 5. Another member cannot read owner's private conversation; non-member gets 404
    await request(app.getHttpServer())
      .get(`/api/workspaces/chat-space/conversations/${created.conversation.id}`)
      .set('Cookie', member.cookie)
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/workspaces/chat-space/conversations')
      .set('Cookie', outsider.cookie)
      .expect(404);
  });
});
