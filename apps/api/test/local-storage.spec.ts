import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {
  PresignAttachmentResponse,
  TaskDetail,
} from '@oxygen-pm/shared';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('local attachment storage', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  async function signup(name: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name, email, password: 'password123'})
      .expect(201);
    return {id: res.body.user.id as string, cookie: res.headers['set-cookie']!};
  }

  async function cleanup() {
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
    process.env.STORAGE_DRIVER = 'local';
    process.env.STORAGE_LOCAL_DIR = await mkdtemp(join(tmpdir(), 'oxygen-uploads-'));
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    await app.init();
  });

  beforeEach(cleanup);
  afterAll(async () => {
    await cleanup();
    await app.close();
    await rm(process.env.STORAGE_LOCAL_DIR!, {recursive: true, force: true});
    delete process.env.STORAGE_DRIVER;
    delete process.env.STORAGE_LOCAL_DIR;
  });

  it('uploads through a signed URL, confirms, downloads as a file, and refuses tampering or a second write', async () => {
    const owner = await signup('Owner', 'local-owner@oxygen.dev');
    const server = app.getHttpServer();
    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'LocalWs', slug: 'localws'}).expect(201);
    const home = await request(server).get('/api/workspaces/localws').set('Cookie', owner.cookie).expect(200);
    const task = await request(server)
      .post('/api/workspaces/localws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId: home.body.projects[0].id, title: 'Attach'})
      .expect(201);
    const base = `/api/workspaces/localws/tasks/${task.body.key}`;

    // A .json file must be stored as bytes, not parsed as the request body.
    const file = {filename: 'data.json', contentType: 'application/json', sizeBytes: 9};
    const presigned = PresignAttachmentResponse.parse(
      (await request(server).post(`${base}/attachments/presign`).set('Cookie', owner.cookie).send(file).expect(200)).body,
    );
    const put = () => request(server).put(presigned.uploadUrl).set('content-type', 'application/json').send('{"a": 1}\n');
    await put().expect(200);
    await put().expect(409);
    await request(server).put(`${presigned.uploadUrl}x`).send('x').expect(404);
    await request(server).get(presigned.uploadUrl).expect(404);

    await request(server)
      .post(`${base}/attachments`)
      .set('Cookie', owner.cookie)
      .send({objectKey: presigned.objectKey, ...file})
      .expect(201);
    const detail = TaskDetail.parse((await request(server).get(base).set('Cookie', owner.cookie).expect(200)).body);
    const download = await request(server).get(detail.attachments![0]!.downloadUrl!).buffer(true).expect(200);
    expect(download.headers['content-disposition']).toContain('data.json');
    expect(download.headers['content-type']).toContain('application/octet-stream');
    expect(Number(download.headers['content-length'])).toBe(9);
  });
});
