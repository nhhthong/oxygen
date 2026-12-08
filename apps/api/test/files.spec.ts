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
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {StorageService} from '../src/files/storage';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-39 S3 presigned uploads and task attachments', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: StorageService;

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
    storage = app.get(StorageService);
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

  it('T-67 deletes individual attachments with role checks, NUL-byte 404, storage cleanup, and best-effort error handling', async () => {
    const owner = await signup('Owner', 'fdel-owner@oxygen.dev');
    const admin = await signup('Admin', 'fdel-admin@oxygen.dev');
    const memberA = await signup('Member A', 'fdel-member-a@oxygen.dev');
    const memberB = await signup('Member B', 'fdel-member-b@oxygen.dev');
    const guest = await signup('Guest', 'fdel-guest@oxygen.dev');
    const outsider = await signup('Outsider', 'fdel-outsider@oxygen.dev');

    const server = app.getHttpServer();
    const wsRes = await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'FDelWs', slug: 'fdelws'}).expect(201);
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: wsRes.body.id, userId: admin.id, role: 'admin'},
        {workspaceId: wsRes.body.id, userId: memberA.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: memberB.id, role: 'member'},
        {workspaceId: wsRes.body.id, userId: guest.id, role: 'guest'},
      ],
    });
    const wsHome = await request(server).get('/api/workspaces/fdelws').set('Cookie', owner.cookie).expect(200);
    const projectId = wsHome.body.projects[0].id as string;

    const task1Key = (await request(server).post('/api/workspaces/fdelws/tasks').set('Cookie', owner.cookie).send({projectId, title: 'T1'}).expect(201)).body.key as string;
    const task2Key = (await request(server).post('/api/workspaces/fdelws/tasks').set('Cookie', owner.cookie).send({projectId, title: 'T2'}).expect(201)).body.key as string;

    async function uploadAs(cookie: string, taskKey: string, filename: string, content: string) {
      const presign = PresignAttachmentResponse.parse(
        (
          await request(server)
            .post(`/api/workspaces/fdelws/tasks/${taskKey}/attachments/presign`)
            .set('Cookie', cookie)
            .send({filename, contentType: 'text/plain', sizeBytes: content.length})
            .expect(200)
        ).body,
      );
      const put = await fetch(presign.uploadUrl, {method: 'PUT', headers: {'content-type': 'text/plain'}, body: content});
      expect(put.ok).toBe(true);
      const confirmed = TaskAttachment.parse(
        (
          await request(server)
            .post(`/api/workspaces/fdelws/tasks/${taskKey}/attachments`)
            .set('Cookie', cookie)
            .send({objectKey: presign.objectKey, filename, contentType: 'text/plain', sizeBytes: content.length})
            .expect(201)
        ).body,
      );
      return {attachment: confirmed, objectKey: presign.objectKey};
    }

    const attA = await uploadAs(memberA.cookie, task1Key, 'a.txt', 'hello-a');
    const attB = await uploadAs(memberA.cookie, task1Key, 'b.txt', 'hello-b');
    const attC = await uploadAs(owner.cookie, task1Key, 'c.txt', 'hello-c');

    // Outsider -> 404; Guest -> 403; other Member -> 403
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attA.attachment.id}`).set('Cookie', outsider.cookie).expect(404);
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attA.attachment.id}`).set('Cookie', guest.cookie).expect(403).expect({code: 'forbidden'});
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attA.attachment.id}`).set('Cookie', memberB.cookie).expect(403).expect({code: 'forbidden'});

    // Cross-task / missing / NUL-byte IDs -> 404
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task2Key}/attachments/${attA.attachment.id}`).set('Cookie', owner.cookie).expect(404).expect({code: 'attachment_not_found'});
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/missing`).set('Cookie', owner.cookie).expect(404).expect({code: 'attachment_not_found'});
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/bad%00id`).set('Cookie', owner.cookie).expect(404).expect({code: 'attachment_not_found'});
    await request(server).delete(`/api/workspaces/fdelws/tasks/BAD%00-1/attachments/${attA.attachment.id}`).set('Cookie', owner.cookie).expect(404).expect({code: 'task_not_found'});

    // Uploader (Member A) deletes own attachment -> 204, DB row & S3 object removed
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attA.attachment.id}`).set('Cookie', memberA.cookie).expect(204);
    expect(await prisma.taskAttachment.findUnique({where: {id: attA.attachment.id}})).toBeNull();
    expect(await storage.size(attA.objectKey)).toBeNull();

    // Admin deletes Member A's second attachment -> 204
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attB.attachment.id}`).set('Cookie', admin.cookie).expect(204);
    expect(await storage.size(attB.objectKey)).toBeNull();

    // Post-commit storage.delete error is caught & logged without failing the 204 response
    const deleteSpy = vi.spyOn(storage, 'delete').mockRejectedValueOnce(new Error('storage offline'));
    await request(server).delete(`/api/workspaces/fdelws/tasks/${task1Key}/attachments/${attC.attachment.id}`).set('Cookie', owner.cookie).expect(204);
    expect(deleteSpy).toHaveBeenCalledWith(attC.objectKey);
    expect(await prisma.taskAttachment.findUnique({where: {id: attC.attachment.id}})).toBeNull();
    deleteSpy.mockRestore();
    // Clean up orphaned object from mocked failure
    await storage.delete(attC.objectKey).catch(() => {});
  });

  it('T-72 isolates private-project task attachments with 404 for non-member Admin and Member (D-13)', async () => {
    const server = app.getHttpServer();
    const owner = await signup('Owner', 'fpriv-owner@oxygen.dev');
    const admin = await signup('Admin', 'fpriv-admin@oxygen.dev');
    const member = await signup('Member', 'fpriv-member@oxygen.dev');

    await request(server).post('/api/workspaces').set('Cookie', owner.cookie).send({name: 'FPriv', slug: 'fprivws'}).expect(201);
    const ws = await prisma.workspace.findUniqueOrThrow({where: {slug: 'fprivws'}});
    await prisma.workspaceMember.createMany({
      data: [
        {workspaceId: ws.id, userId: admin.id, role: 'admin'},
        {workspaceId: ws.id, userId: member.id, role: 'member'},
      ],
    });

    const privProj = (
      await request(server)
        .post('/api/workspaces/fprivws/projects')
        .set('Cookie', owner.cookie)
        .send({name: 'Private Files', key: 'PFL', visibility: 'private'})
        .expect(201)
    ).body;
    const privTaskKey = (
      await request(server)
        .post('/api/workspaces/fprivws/tasks')
        .set('Cookie', owner.cookie)
        .send({projectId: privProj.id, title: 'Secret File Task'})
        .expect(201)
    ).body.key as string;

    // Owner uploads an attachment
    const presign = PresignAttachmentResponse.parse(
      (
        await request(server)
          .post(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments/presign`)
          .set('Cookie', owner.cookie)
          .send({filename: 'secret.txt', contentType: 'text/plain', sizeBytes: 6})
          .expect(200)
      ).body,
    );
    await fetch(presign.uploadUrl, {method: 'PUT', headers: {'content-type': 'text/plain'}, body: 'secret'});
    const att = TaskAttachment.parse(
      (
        await request(server)
          .post(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments`)
          .set('Cookie', owner.cookie)
          .send({objectKey: presign.objectKey, filename: 'secret.txt', contentType: 'text/plain', sizeBytes: 6})
          .expect(201)
      ).body,
    );

    // Non-member Admin & Member -> 404 task_not_found on presign, confirm, and delete
    for (const user of [admin, member]) {
      await request(server)
        .post(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments/presign`)
        .set('Cookie', user.cookie)
        .send({filename: 'nope.txt', contentType: 'text/plain', sizeBytes: 4})
        .expect(404)
        .expect({code: 'task_not_found'});
      await request(server)
        .post(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments`)
        .set('Cookie', user.cookie)
        .send({objectKey: presign.objectKey, filename: 'nope.txt', contentType: 'text/plain', sizeBytes: 4})
        .expect(404)
        .expect({code: 'task_not_found'});
      await request(server)
        .delete(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments/${att.id}`)
        .set('Cookie', user.cookie)
        .expect(404)
        .expect({code: 'task_not_found'});
    }

    // Adding Admin to PFL grants access to delete the attachment
    await request(server)
      .post('/api/workspaces/fprivws/projects/PFL/members')
      .set('Cookie', owner.cookie)
      .send({userId: admin.id})
      .expect(201);
    await request(server)
      .delete(`/api/workspaces/fprivws/tasks/${privTaskKey}/attachments/${att.id}`)
      .set('Cookie', admin.cookie)
      .expect(204);
  });
});
