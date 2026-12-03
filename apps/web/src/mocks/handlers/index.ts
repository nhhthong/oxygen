import {authHandlers} from './auth';
import {workspaceHandlers} from './workspaces';

export const handlers = [...authHandlers, ...workspaceHandlers];
