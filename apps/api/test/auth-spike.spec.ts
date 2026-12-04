import 'reflect-metadata';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import request from 'supertest';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {AppModule} from '../src/app.module';
import {setupApp} from '../src/app.setup';
import {PrismaService} from '../src/prisma/prisma.service';

describe('T-33 auth spike (NestJS + Prisma + Better Auth)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({bodyParser: false});
    setupApp(app);
    prisma = app.get(PrismaService);
    await app.init();

    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  it('GET /api/health returns 200 {ok: true}', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body).toEqual({ok: true});
  });

  it('signs up, signs in, and returns Better Auth session with Set-Cookie', async () => {
    const email = 'spike@oxygen.dev';
    const password = 'password123';

    const signupRes = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .send({name: 'Spike User', email, password})
      .expect(200);
    expect(signupRes.body.user.email).toBe(email);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .send({email, password})
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(Array.isArray(cookies) ? cookies.length : 0).toBeGreaterThan(0);

    const sessionRes = await request(app.getHttpServer())
      .get('/api/auth/get-session')
      .set('Cookie', cookies!)
      .expect(200);

    expect(sessionRes.body.user.email).toBe(email);
    expect(sessionRes.body.session.userId).toBe(sessionRes.body.user.id);
  });
});
