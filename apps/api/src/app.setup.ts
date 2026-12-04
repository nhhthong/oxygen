import type {INestApplication} from '@nestjs/common';
import {toNodeHandler} from 'better-auth/node';
import express, {type NextFunction, type Request, type Response} from 'express';
import {createAuth} from './auth/auth';
import {PrismaService} from './prisma/prisma.service';

export function setupApp(app: INestApplication): void {
  const prisma = app.get(PrismaService);
  const auth = createAuth(prisma);
  const authHandler = toNodeHandler(auth);
  const jsonParser = express.json();

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.url === '/api/auth' || req.url.startsWith('/api/auth/')) {
      void authHandler(req, res).catch(next);
      return;
    }
    jsonParser(req, res, next);
  });
}
