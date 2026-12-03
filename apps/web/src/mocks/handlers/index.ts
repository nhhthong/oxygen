import {authHandlers} from './auth';
import {chatHandlers} from './chat';
import {taskHandlers} from './tasks';
import {workspaceHandlers} from './workspaces';

export const handlers = [...authHandlers, ...workspaceHandlers, ...taskHandlers, ...chatHandlers];
