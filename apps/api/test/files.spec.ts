import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {
  MAX_ATTACHMENT_BYTES,
  PresignAttachmentResponse,
  TaskAttachment,
  TaskDetail,
} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-39 S3 presigned uploads and task attachments', () => {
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
    process.env.STORAGE_DRIVER = 's3';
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
    delete process.env.STORAGE_DRIVER;
  });

  it('presigns upload, rejects > 25 MB, uploads to S3, confirms attachment, and serves downloadUrl in TaskDetail', async () => {
    const owner = await signup('Owner', 'files-owner@oxygen.dev');
    const outsider = await signup('Outsider', 'files-outsider@oxygen.dev');

    const wsRes = await request(app.getHttpServer())
      .post('/api/workspaces')
      .set('Cookie', owner.cookie)
      .send({name: 'FilesWs', slug: 'filesws'})
      .expect(201);
    const wsHome = await request(app.getHttpServer())
      .get(`/api/workspaces/${wsRes.body.slug}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    const projectId = wsHome.body.projects[0].id as string;

    const taskRes = await request(app.getHttpServer())
      .post('/api/workspaces/filesws/tasks')
      .set('Cookie', owner.cookie)
      .send({projectId, title: 'Attach file'})
      .expect(201);
    const taskKey = taskRes.body.key as string;

    // Reject > 25 MB
    await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments/presign`)
      .set('Cookie', owner.cookie)
      .send({filename: 'huge.bin', contentType: 'application/octet-stream', sizeBytes: MAX_ATTACHMENT_BYTES + 1})
      .expect(400)
      .expect({code: 'invalid_request'});

    // Presign valid file
    const payload = Buffer.from('hello oxygen s3 attachment');
    const presignRes = await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments/presign`)
      .set('Cookie', owner.cookie)
      .send({filename: 'hello.txt', contentType: 'text/plain', sizeBytes: payload.length})
      .expect(200);
    const presigned = PresignAttachmentResponse.parse(presignRes.body);

    // Upload directly to S3 via presigned URL
    const putRes = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      headers: {'content-type': 'text/plain'},
      body: payload,
    });
    expect(putRes.ok).toBe(true);

    // Confirm attachment
    const confirmRes = await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments`)
      .set('Cookie', owner.cookie)
      .send({
        objectKey: presigned.objectKey,
        filename: 'hello.txt',
        contentType: 'text/plain',
        sizeBytes: payload.length,
      })
      .expect(201);
    const attachment = TaskAttachment.parse(confirmRes.body);
    expect(attachment.filename).toBe('hello.txt');
    expect(attachment.downloadUrl).toBeDefined();

    // GET /tasks/:key includes attachment with working presigned downloadUrl
    const detailRes = await request(app.getHttpServer())
      .get(`/api/workspaces/filesws/tasks/${taskKey}`)
      .set('Cookie', owner.cookie)
      .expect(200);
    const detail = TaskDetail.parse(detailRes.body);
    expect(detail.attachments).toHaveLength(1);
    const dlRes = await fetch(detail.attachments![0]!.downloadUrl!);
    expect(dlRes.ok).toBe(true);
    expect(await dlRes.text()).toBe('hello oxygen s3 attachment');

    // Filename with .. in name (not traversal) succeeds
    const dotPresign = await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments/presign`)
      .set('Cookie', owner.cookie)
      .send({filename: 'foo..bar.txt', contentType: 'text/plain', sizeBytes: 3})
      .expect(200);
    await fetch(dotPresign.body.uploadUrl, {method: 'PUT', headers: {'content-type': 'text/plain'}, body: 'abc'});
    await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments`)
      .set('Cookie', owner.cookie)
      .send({objectKey: dotPresign.body.objectKey, filename: 'foo..bar.txt', contentType: 'text/plain', sizeBytes: 3})
      .expect(201);

    // Non-member -> 404
    await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments/presign`)
      .set('Cookie', outsider.cookie)
      .send({filename: 'x.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(404);

    // T-56: Guest -> 403 forbidden on presign and confirm
    const guest = await signup('Guest', 'files-guest@oxygen.dev');
    await prisma.workspaceMember.create({data: {workspaceId: wsRes.body.id, userId: guest.id, role: 'guest'}});
    await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments/presign`)
      .set('Cookie', guest.cookie)
      .send({filename: 'x.txt', contentType: 'text/plain', sizeBytes: 5})
      .expect(403)
      .expect({code: 'forbidden'});
    await request(app.getHttpServer())
      .post(`/api/workspaces/filesws/tasks/${taskKey}/attachments`)
      .set('Cookie', guest.cookie)
      .send({objectKey: presigned.objectKey, filename: 'hello.txt', contentType: 'text/plain', sizeBytes: payload.length})
      .expect(403)
      .expect({code: 'forbidden'});
  });
});
