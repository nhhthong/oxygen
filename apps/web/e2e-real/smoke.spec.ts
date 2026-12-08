import {randomBytes} from 'node:crypto';
import {CreateApiTokenResponse, ProjectList, TaskList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from '../e2e/fixtures';

test('real-API smoke: auth/onboarding, project & custom statuses, tasks & cursor pagination, realtime sync, and /mcp proxy', async ({
  page,
  context,
  browser,
  request,
}) => {
  const runId = randomBytes(4).toString('hex');
  const email = `smoke-${runId}@oxygen.dev`;
  const workspaceName = `Smoke ${runId}`;
  const slug = `smoke-${runId}`;

  // 1. Auth & onboarding: sign up fresh user, create workspace, land on Home
  await page.goto('/signup');
  await page.getByLabel(en.Signup.nameLabel).fill('Grace Hopper');
  await page.getByLabel(en.Signup.emailLabel).fill(email);
  await page.getByLabel(en.Signup.passwordLabel).fill('correct-horse');
  const [signupRes] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith('/api/auth/signup') && res.request().method() === 'POST'),
    page.getByRole('button', {name: en.Signup.submit}).click(),
  ]);
  expect(signupRes.status()).toBe(201);

  await page.getByRole('button', {name: en.Signup.continue}).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(en.Onboarding.nameLabel).fill(workspaceName);
  await expect(page.getByLabel(en.Onboarding.slugLabel)).toHaveValue(slug);
  const [wsRes] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith('/api/workspaces') && res.request().method() === 'POST'),
    page.getByRole('button', {name: en.Onboarding.create}).click(),
  ]);
  expect(wsRes.status()).toBe(201);

  await page.getByRole('button', {name: en.Onboarding.skip}).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/home$`));
  await expect(page.getByRole('main').getByRole('heading', {name: en.Home.title})).toBeVisible();

  // 2. Project CRUD & custom statuses
  await page.goto(`/${slug}/projects`);
  const main = page.getByRole('main');
  const pt = en.Projects;

  const createProject = async (name: string, key: string) => {
    await main.getByRole('button', {name: pt.create.newProject}).click();
    const dialog = page.getByRole('dialog', {name: pt.create.dialogTitle});
    await dialog.getByRole('textbox', {name: pt.create.fields.name}).fill(name);
    await dialog.getByRole('textbox', {name: pt.create.fields.key}).fill(key);
    await dialog.getByRole('button', {name: pt.create.create}).click();
    await expect(dialog).toBeHidden();
    await expect(main.getByRole('row').filter({hasText: name})).toBeVisible();
  };

  await createProject('Alpha', 'ALP');
  await createProject('Throwaway', 'TMP');

  // Delete throwaway project
  await page.goto(`/${slug}/projects/TMP`);
  await expect(main.getByRole('heading', {level: 1, name: 'Throwaway'})).toBeVisible();
  await main.getByRole('button', {name: pt.delete.button}).click();
  const deleteProjectDialog = page.getByRole('alertdialog', {
    name: pt.delete.dialogTitle.replace('{name}', 'Throwaway'),
  });
  await deleteProjectDialog.getByRole('button', {name: pt.delete.confirm}).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/projects$`));
  await expect(main.getByRole('link', {name: 'Throwaway'})).toHaveCount(0);

  // Edit, archive, and unarchive Alpha
  await page.goto(`/${slug}/projects/ALP`);
  await expect(main.getByRole('heading', {level: 1, name: 'Alpha'})).toBeVisible();
  await main.getByRole('button', {name: pt.edit.button}).click();
  const editDialog = page.getByRole('dialog', {name: pt.edit.dialogTitle});
  await editDialog.getByRole('textbox', {name: pt.edit.fields.name}).fill('Alpha Core');
  await editDialog.getByRole('combobox', {name: pt.edit.fields.status}).click();
  await page.getByRole('option', {name: pt.status.archived}).click();
  await editDialog.getByRole('button', {name: pt.edit.save}).click();
  await expect(editDialog).toBeHidden();
  await expect(main.getByRole('heading', {level: 1, name: 'Alpha Core'})).toBeVisible();
  await expect(main.getByText(pt.status.archived, {exact: true})).toBeVisible();

  await main.getByRole('button', {name: pt.edit.button}).click();
  await editDialog.getByRole('combobox', {name: pt.edit.fields.status}).click();
  await page.getByRole('option', {name: pt.status.active}).click();
  await editDialog.getByRole('button', {name: pt.edit.save}).click();
  await expect(editDialog).toBeHidden();
  await expect(main.getByText(pt.status.active, {exact: true})).toBeVisible();

  // Add, rename, and delete a custom status
  await page.getByRole('tab', {name: en.Project.views.board}).click();
  const st = pt.statuses;
  await main.getByRole('button', {name: st.button}).click();
  const statusDialog = page.getByRole('dialog', {name: st.dialogTitle});
  await statusDialog.getByRole('textbox', {name: st.fields.newName}).fill('QA Review');
  await statusDialog.getByRole('button', {name: st.add}).click();
  const qaInput = statusDialog.getByRole('textbox', {name: st.fields.nameFor.replace('{name}', 'QA Review')});
  await expect(qaInput).toBeVisible();
  await qaInput.fill('QA Verified');
  await statusDialog.getByRole('button', {name: st.saveRow.replace('{name}', 'QA Review')}).click();
  await expect(statusDialog.getByRole('textbox', {name: st.fields.nameFor.replace('{name}', 'QA Verified')})).toBeVisible();
  await statusDialog.getByRole('button', {name: st.deleteRow.replace('{name}', 'QA Verified')}).click();
  await expect(statusDialog.getByRole('textbox', {name: st.fields.nameFor.replace('{name}', 'QA Verified')})).toHaveCount(0);
  await statusDialog.getByRole('button', {name: st.done, exact: true}).click();
  await expect(statusDialog).toBeHidden();

  // 3. Task CRUD & cursor pagination
  await page.getByRole('button', {name: en.Shell.quickCreate.button}).click();
  const qc = page.getByRole('dialog', {name: en.Shell.quickCreate.title});
  await qc.getByRole('textbox', {name: en.Shell.quickCreate.taskTitle}).fill('Smoke task 1');
  await qc.getByRole('button', {name: en.Shell.quickCreate.create}).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/tasks/ALP-1$`));

  const projectsRes = await page.request.get(`/api/workspaces/${slug}/projects`);
  expect(projectsRes.status()).toBe(200);
  const {projects} = ProjectList.parse(await projectsRes.json());
  const alphaProject = projects.find((p) => p.key === 'ALP');
  expect(alphaProject).toBeDefined();

  for (const title of ['Smoke task 2', 'Smoke task 3']) {
    const createRes = await page.request.post(`/api/workspaces/${slug}/tasks`, {
      data: {projectId: alphaProject!.id, title},
    });
    expect(createRes.status()).toBe(201);
  }

  // Verify cursor pagination returns distinct pages
  const p1Res = await page.request.get(`/api/workspaces/${slug}/tasks?project=ALP&limit=2`);
  expect(p1Res.status()).toBe(200);
  const page1 = TaskList.parse(await p1Res.json());
  expect(page1.tasks).toHaveLength(2);
  expect(typeof page1.nextCursor).toBe('string');

  const p2Res = await page.request.get(
    `/api/workspaces/${slug}/tasks?project=ALP&limit=2&cursor=${encodeURIComponent(page1.nextCursor!)}`,
  );
  expect(p2Res.status()).toBe(200);
  const page2 = TaskList.parse(await p2Res.json());
  expect(page2.tasks).toHaveLength(1);
  expect(page2.nextCursor).toBeNull();
  const seenIds = new Set([...page1.tasks, ...page2.tasks].map((t) => t.id));
  expect(seenIds.size).toBe(3);

  // Verify task list & delete a task via UI
  await page.goto(`/${slug}/tasks`);
  await expect(main.getByRole('link', {name: 'Smoke task 1'})).toBeVisible();
  await main.getByRole('link', {name: 'Smoke task 1'}).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('heading', {level: 1, name: 'Smoke task 1'})).toBeVisible();
  await drawer.getByRole('button', {name: en.TaskDetail.delete}).click();
  await page.getByRole('alertdialog').getByRole('button', {name: en.TaskDetail.delete}).click();
  await expect(drawer).toBeHidden();
  await expect(main.getByRole('link', {name: 'Smoke task 1'})).toHaveCount(0);

  // 4. Two-browser-context live realtime sync via Socket.IO without reload
  const storageState = await context.storageState();
  const contextB = await browser.newContext({storageState});
  const pageB = await contextB.newPage();
  const pageBErrors: string[] = [];
  pageB.on('console', (msg) => {
    if (msg.type() === 'error') pageBErrors.push(`${msg.text()} (${msg.location().url})`);
  });
  pageB.on('pageerror', (err) => pageBErrors.push(err.message));

  try {
    const socketConnected = pageB.waitForResponse(
      (res) => res.url().includes('/socket.io') && res.request().method() === 'POST' && res.status() === 200,
    );
    await pageB.goto(`/${slug}/projects/ALP`);
    await expect(pageB.getByRole('main').getByText('Smoke task 2')).toBeVisible();
    await socketConnected;

    // Create a task from Context A; Context B updates automatically without reload
    const realtimeRes = await page.request.post(`/api/workspaces/${slug}/tasks`, {
      data: {projectId: alphaProject!.id, title: 'Realtime Sync Task'},
    });
    expect(realtimeRes.status()).toBe(201);

    await expect(pageB.getByRole('main').getByText('Realtime Sync Task')).toBeVisible({timeout: 15_000});
    expect(pageBErrors, 'Context B console errors').toEqual([]);
  } finally {
    await contextB.close();
  }

  // 5. /mcp proxy check through Next.js (unauthenticated 401 + authenticated tools/list & list_projects)
  const unauthMcp = await request.post('/mcp', {
    headers: {'content-type': 'application/json', accept: 'application/json, text/event-stream'},
    data: {jsonrpc: '2.0', id: 1, method: 'tools/list', params: {}},
  });
  expect(unauthMcp.status()).toBe(401);

  const tokenRes = await page.request.post('/api/tokens', {data: {name: 'Smoke MCP'}});
  expect(tokenRes.status()).toBe(201);
  const {secret} = CreateApiTokenResponse.parse(await tokenRes.json());

  const mcpHeaders = {
    authorization: `Bearer ${secret}`,
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };

  const toolsRes = await request.post('/mcp', {
    headers: mcpHeaders,
    data: {jsonrpc: '2.0', id: 1, method: 'tools/list', params: {}},
  });
  expect(toolsRes.status()).toBe(200);
  const toolsBody = (await toolsRes.json()) as {result?: {tools?: Array<{name: string}>}};
  expect(toolsBody.result?.tools?.some((tool) => tool.name === 'list_projects')).toBe(true);

  const listProjectsRes = await request.post('/mcp', {
    headers: mcpHeaders,
    data: {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {name: 'list_projects', arguments: {workspaceSlug: slug}},
    },
  });
  expect(listProjectsRes.status()).toBe(200);
  const listProjectsBody = (await listProjectsRes.json()) as {
    result?: {content?: Array<{text?: string}>};
  };
  expect(listProjectsBody.result?.content?.[0]?.text).toContain('Alpha Core');
});
