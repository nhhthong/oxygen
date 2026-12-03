import {authHandlers} from './auth';
import {taskHandlers} from './tasks';
import {workspaceHandlers} from './workspaces';

export const handlers = [...authHandlers, ...workspaceHandlers, ...taskHandlers];
