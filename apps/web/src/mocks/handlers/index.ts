import {authHandlers} from './auth';
import {chatHandlers} from './chat';
import {projectHandlers} from './projects';
import {taskHandlers} from './tasks';
import {workspaceHandlers} from './workspaces';

export const handlers = [...authHandlers, ...workspaceHandlers, ...projectHandlers, ...taskHandlers, ...chatHandlers];
