import type {INestApplication} from '@nestjs/common';
import type {ApiErrorBody} from '@oxygen-pm/shared';
import {toNodeHandler} from 'better-auth/node';
import express, {type NextFunction, type Request, type Response} from 'express';
import {AuthService} from './auth/auth.service';

const BETTER_AUTH_PREFIXES = [
  '/api/auth/sign-in/',
  '/api/auth/sign-up/',
  '/api/auth/get-session',
  '/api/auth/sign-out',
  '/api/auth/callback/',
  '/api/auth/error',
];

export function setupApp(app: INestApplication): void {
  const {auth} = app.get(AuthService);
  const authHandler = toNodeHandler(auth);
  const jsonParser = express.json();

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (BETTER_AUTH_PREFIXES.some((prefix) => req.url.startsWith(prefix))) {
      void authHandler(req, res).catch(next);
      return;
    }
    // An uploaded .json file is bytes to store, not a request body to parse.
    if (req.method === 'PUT' && req.url.startsWith('/api/storage?')) {
      next();
      return;
    }
    jsonParser(req, res, (err) => {
      if (err) {
        res.status(400).json({code: 'invalid_request'} satisfies ApiErrorBody);
        return;
      }
      next();
    });
  });
}
