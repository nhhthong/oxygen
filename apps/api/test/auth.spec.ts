import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {ForgotPasswordResponse, ResetPasswordResponse, Session} from '@oxygen-pm/shared';
import request from 'supertest';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {MailService} from '../src/mail/mail.service';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-34 auth endpoints (/api/auth/*)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mail: MailService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({imports: [AppModule]}).compile();
    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    mail = app.get(MailService);
    await app.init();
  });

  beforeEach(async () => {
    await prisma.verification.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.verification.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  it('rejects unauthenticated GET /api/auth/session and PATCH /api/auth/me with 401', async () => {
    const s = await request(app.getHttpServer()).get('/api/auth/session').expect(401);
    expect(s.body).toEqual({code: 'unauthenticated'});

    const m = await request(app.getHttpServer()).patch('/api/auth/me').send({name: 'New'}).expect(401);
    expect(m.body).toEqual({code: 'unauthenticated'});
  });

  it('signs up, prevents duplicate email, logs in, updates profile, and logs out', async () => {
    const email = 'alice@oxygen.dev';
    const password = 'password123';

    const signupRes = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name: 'Alice', email, password})
      .expect(201);
    const parsedSignup = Session.parse(signupRes.body);
    expect(parsedSignup.user.email).toBe(email);
    expect(parsedSignup.workspaces).toEqual([]);

    const dupRes = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name: 'Alice 2', email: 'ALICE@oxygen.dev', password})
      .expect(409);
    expect(dupRes.body).toEqual({code: 'email_taken'});

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({email, password: 'wrong'})
      .expect(401)
      .expect({code: 'invalid_credentials'});

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({email, password})
      .expect(200);
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(Session.parse(loginRes.body).user.name).toBe('Alice');

    const sessionRes = await request(app.getHttpServer())
      .get('/api/auth/session')
      .set('Cookie', cookies!)
      .expect(200);
    expect(Session.parse(sessionRes.body).user.email).toBe(email);

    const meRes = await request(app.getHttpServer())
      .patch('/api/auth/me')
      .set('Cookie', cookies!)
      .send({name: 'Alice Updated'})
      .expect(200);
    expect(Session.parse(meRes.body).user.name).toBe('Alice Updated');

    await request(app.getHttpServer()).post('/api/auth/logout').set('Cookie', cookies!).expect(204);
    await request(app.getHttpServer()).get('/api/auth/session').set('Cookie', cookies!).expect(401);
  });

  it('validates forgot-password, resend-verification, and invalid payloads', async () => {
    await request(app.getHttpServer()).post('/api/auth/signup').send({name: '', email: 'bad', password: '1'}).expect(400);

    const fp = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({email: 'anyone@oxygen.dev'})
      .expect(202);
    expect(ForgotPasswordResponse.parse(fp.body)).toEqual({accepted: true});

    const rv = await request(app.getHttpServer())
      .post('/api/auth/resend-verification')
      .send({email: 'anyone@oxygen.dev'})
      .expect(202);
    expect(ForgotPasswordResponse.parse(rv.body)).toEqual({accepted: true});

    await request(app.getHttpServer()).post('/api/auth/forgot-password').send({email: 'not-an-email'}).expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name: 'Ada\u0000', email: 'nullbyte@oxygen.dev', password: 'password123'})
      .expect(400)
      .expect({code: 'invalid_request'});

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('content-type', 'application/json')
      .send('{bad json')
      .expect(400)
      .expect({code: 'invalid_request'});
  });

  it('T-64 sends a password reset token via MailService, resets password, and rejects token reuse', async () => {
    const email = 'reset@oxygen.dev';
    const oldPassword = 'old-password-123';
    const newPassword = 'new-password-456';
    const sendSpy = vi.spyOn(mail, 'send').mockResolvedValue();

    await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({name: 'Reset User', email, password: oldPassword})
      .expect(201);

    const unknownFp = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({email: 'nobody@oxygen.dev'})
      .expect(202);
    expect(ForgotPasswordResponse.parse(unknownFp.body)).toEqual({accepted: true});
    expect(sendSpy).not.toHaveBeenCalled();

    const fp = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({email})
      .expect(202);
    expect(ForgotPasswordResponse.parse(fp.body)).toEqual({accepted: true});
    expect(sendSpy).toHaveBeenCalledTimes(1);

    const sent = sendSpy.mock.calls[0]?.[0];
    expect(sent?.to).toBe(email);
    const match = sent?.text.match(/\/reset-password\?token=([^\s&]+)/);
    expect(match?.[1]).toBeTruthy();
    const token = decodeURIComponent(match![1]!);

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({token: 'bogus-token', password: newPassword})
      .expect(400)
      .expect({code: 'invalid_token'});

    const resetRes = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({token, password: newPassword})
      .expect(200);
    expect(ResetPasswordResponse.parse(resetRes.body)).toEqual({ok: true});

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({email, password: oldPassword})
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({email, password: newPassword})
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({token, password: 'another-password-789'})
      .expect(400)
      .expect({code: 'invalid_token'});
  });
});
