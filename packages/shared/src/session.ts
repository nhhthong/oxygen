import {z} from 'zod';
import {SessionUser} from './auth';
import {WorkspaceMembership} from './workspace';

/** Body of `POST /api/auth/login` and `POST /api/auth/signup`. */
export const Session = z.object({
  user: SessionUser,
  workspaces: z.array(WorkspaceMembership),
});
export type Session = z.infer<typeof Session>;
