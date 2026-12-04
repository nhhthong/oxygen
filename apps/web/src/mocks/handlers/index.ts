import {authHandlers} from './auth';
import {chatHandlers} from './chat';
import {dashboardHandlers} from './dashboard';
import {projectHandlers} from './projects';
import {taskHandlers} from './tasks';
import {tokenHandlers} from './tokens';
import {workspaceHandlers} from './workspaces';

export const handlers = [...authHandlers, ...workspaceHandlers, ...projectHandlers, ...taskHandlers, ...chatHandlers, ...dashboardHandlers, ...tokenHandlers];
