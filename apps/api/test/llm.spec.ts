import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {LlmKeySettings} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {LlmService} from '../src/llm/llm.service';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-42 workspace-scoped LLM key settings', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let llmService: LlmService;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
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
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    llmService = app.get(LlmService);
    await app.init();
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('enforces D-6 roles, masked reads, URL validation, encryption round-trip, and non-member 404', async () => {
    const owner = await signup('Owner', 'llm-owner@oxygen.dev');
    const member = await signup('Member', 'llm-member@oxygen.dev');
    const outsider = await signup('Outsider', 'llm-outsider@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'LlmWs', slug: 'llmws'})
      .expect(201);
    await prisma.workspaceMember.create({
      data: {workspaceId: wsRes.body.id, userId: member.id, role: 'member'},
    });

    // Empty initially
    const emptyRes = await request(app.getHttpServer())
      .get('/api/workspaces/llmws/llm-key')
      .set('Cookie', member.cookie)
      .expect(200);
    expect(LlmKeySettings.parse(emptyRes.body)).toEqual({key: null});

    // Member cannot PUT or DELETE (403)
    await request(app.getHttpServer())
      .put('/api/workspaces/llmws/llm-key')
      .set('Cookie', member.cookie)
      .send({provider: 'anthropic', apiKey: 'sk-ant-1234567890'})
      .expect(403);
    await request(app.getHttpServer())
      .delete('/api/workspaces/llmws/llm-key')
      .set('Cookie', member.cookie)
      .expect(403);

    // Non-member gets 404
    await request(app.getHttpServer()).get('/api/workspaces/llmws/llm-key').set('Cookie', outsider.cookie).expect(404);

    // D-6 URL check: non-localhost http rejected (400), http://localhost allowed (200)
    await request(app.getHttpServer())
      .put('/api/workspaces/llmws/llm-key')
      .set('Cookie', owner.cookie)
      .send({provider: 'openai-compatible', apiKey: 'sk-local-abcd1234', baseUrl: 'http://evil.example.com/v1'})
      .expect(400);

    const savedRes = await request(app.getHttpServer())
      .put('/api/workspaces/llmws/llm-key')
      .set('Cookie', owner.cookie)
      .send({provider: 'openai-compatible', apiKey: 'sk-local-abcd1234', baseUrl: 'http://localhost:11434/v1'})
      .expect(200);
    const settings = LlmKeySettings.parse(savedRes.body);
    expect(settings.key?.last4).toBe('1234');
    expect(settings.key?.baseUrl).toBe('http://localhost:11434/v1');

    // Member reads masked key
    const memberRead = await request(app.getHttpServer())
      .get('/api/workspaces/llmws/llm-key')
      .set('Cookie', member.cookie)
      .expect(200);
    expect(LlmKeySettings.parse(memberRead.body).key?.last4).toBe('1234');

    // Decrypted round-trip matches raw key
    const decrypted = await llmService.getDecryptedKey(wsRes.body.id);
    expect(decrypted).toEqual({
      provider: 'openai-compatible',
      apiKey: 'sk-local-abcd1234',
      baseUrl: 'http://localhost:11434/v1',
      model: null,
    });

    // Admin can save anthropic key
    const admin = await signup('Admin', 'llm-admin@oxygen.dev');
    await prisma.workspaceMember.create({
      data: {workspaceId: wsRes.body.id, userId: admin.id, role: 'admin'},
    });
    const adminPut = await request(app.getHttpServer())
      .put('/api/workspaces/llmws/llm-key')
      .set('Cookie', admin.cookie)
      .send({provider: 'anthropic', apiKey: 'sk-ant-99998888'})
      .expect(200);
    expect(LlmKeySettings.parse(adminPut.body).key?.last4).toBe('8888');

    // Owner deletes key
    await request(app.getHttpServer())
      .delete('/api/workspaces/llmws/llm-key')
      .set('Cookie', owner.cookie)
      .expect(204);
    const afterDelete = await request(app.getHttpServer())
      .get('/api/workspaces/llmws/llm-key')
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(LlmKeySettings.parse(afterDelete.body)).toEqual({key: null});
  });
});
