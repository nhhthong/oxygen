import {authHandlers} from './auth';
import {chatHandlers} from './chat';
import {cycleHandlers} from './cycles';
import {dashboardHandlers} from './dashboard';
import {projectHandlers} from './projects';
import {taskHandlers} from './tasks';
import {llmHandlers} from './llm';
import {notificationHandlers} from './notifications';
import {tokenHandlers} from './tokens';
import {workspaceHandlers} from './workspaces';

export const handlers = [
  ...authHandlers,
  ...workspaceHandlers,
  ...projectHandlers,
  ...cycleHandlers,
  ...taskHandlers,
  ...chatHandlers,
  ...dashboardHandlers,
  ...tokenHandlers,
  ...llmHandlers,
  ...notificationHandlers,
];
