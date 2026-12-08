import {TaskList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

test.describe('project page', () => {
  test.beforeEach(({page}) => signIn(page));

  test('lists only the project’s tasks, without a project column, and opens a task in the drawer', async ({page}) => {
    await page.goto('/acme/projects');
    const response = page.waitForResponse((res) => res.url().includes('/api/workspaces/acme/tasks?project=OXY'));
    await page.getByRole('main').getByRole('link', {name: 'Oxygen Web'}).click();
    await expect(page).toHaveURL('/acme/projects/OXY');
    const {tasks} = TaskList.parse(await (await response).json());
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((task) => task.key.startsWith('OXY-'))).toBe(true);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: 'Oxygen Web'})).toBeVisible();
    await expect(main.getByRole('columnheader', {name: en.Tasks.columns.project})).toHaveCount(0);
    await expect(main.getByRole('row').filter({has: page.getByRole('cell')})).toHaveCount(tasks.length);

    await main.getByRole('link').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(/\/acme\/tasks\/OXY-\d+$/);
  });

  test('shows a board with one column per status; drag and the card menu move and save cards', async ({page}) => {
    const response = page.waitForResponse((res) => res.url().includes('/api/workspaces/acme/tasks?project=OXY'));
    await page.goto('/acme/projects/OXY');
    const {tasks} = TaskList.parse(await (await response).json());
    await page.getByRole('tab', {name: en.Project.views.board}).click();
    await expect(page).toHaveURL('/acme/projects/OXY?view=board');

    const board = page.getByRole('list', {name: en.Board.label});
    const column = (name: string) => board.getByRole('listitem', {name, exact: true});
    const names = ['Backlog', 'Todo', 'In Progress', 'In Review', 'Done', 'Canceled'];
    await expect(board.getByRole('listitem')).toHaveCount(names.length);
    for (const name of names) {
      const count = tasks.filter((task) => task.status.name === name).length;
      await expect(column(name).getByRole('heading', {name})).toBeVisible();
      await expect(column(name).locator('[data-task]')).toHaveCount(count);
    }
    const todo = tasks.filter((task) => task.status.name === 'Todo');
    const done = tasks.filter((task) => task.status.name === 'Done').length;
    const [a, b] = todo;
    if (!a || !b) throw new Error('the seed needs two Todo tasks in OXY');

    // Pointer drag over Done then Escape cancels the move.
    const card = column('Todo').locator(`[data-task="${a.key}"]`);
    const from = (await card.locator('span').first().boundingBox())!;
    const to = (await column('Done').boundingBox())!;
    await page.mouse.move(from.x + 2, from.y + 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 60, {steps: 8});
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(column('Todo').locator(`[data-task="${a.key}"]`)).toBeVisible();
    await expect(column('Done').locator('[data-task]')).toHaveCount(done);

    // Pointer drag Todo → Done.
    const fromAfterCancel = (await card.locator('span').first().boundingBox())!;
    await page.mouse.move(fromAfterCancel.x + 2, fromAfterCancel.y + 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 60, {steps: 8});
    await page.mouse.up();
    await expect(column('Done').locator(`[data-task="${a.key}"]`)).toBeVisible();
    await expect(column('Done').locator('[data-task]')).toHaveCount(done + 1);

    // Keyboard path: the card menu.
    await column('Todo').getByRole('button', {name: en.Board.cardActions.replace('{key}', b.key)}).click();
    await page.getByRole('menuitem', {name: en.Board.moveTo.replace('{status}', 'In Review')}).click();
    await expect(column('In Review').locator(`[data-task="${b.key}"]`)).toBeVisible();

    await page.reload();
    await expect(column('Todo').locator(`[data-task="${a.key}"]`)).toBeVisible();
    await expect(column('Done').locator('[data-task]')).toHaveCount(done);

    await column('Todo').getByRole('link', {name: a.title}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(`/acme/tasks/${a.key}`);
  });

  test('Owner edits and archives the project from the header dialog', async ({page}) => {
    const t = en.Projects;
    await page.goto('/acme/projects/OXY');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: 'Oxygen Web'})).toBeVisible();

    await main.getByRole('button', {name: t.edit.button}).click();
    const dialog = page.getByRole('dialog', {name: t.edit.dialogTitle});
    await dialog.getByRole('textbox', {name: t.edit.fields.name}).fill('Oxygen Platform');
    await dialog.getByRole('textbox', {name: t.edit.fields.description}).fill('Archived flagship web app');
    await dialog.getByRole('combobox', {name: t.edit.fields.status}).click();
    await page.getByRole('option', {name: t.status.archived}).click();
    await dialog.getByRole('combobox', {name: t.edit.fields.color}).click();
    await page.getByRole('option', {name: t.edit.colors.purple}).click();
    await dialog.getByRole('button', {name: t.edit.save}).click();

    await expect(dialog).toBeHidden();
    await expect(main.getByRole('heading', {level: 1, name: 'Oxygen Platform'})).toBeVisible();
    await expect(main.getByText('Archived flagship web app')).toBeVisible();
    await expect(main.getByText(t.status.archived, {exact: true})).toBeVisible();
    await expect(main.locator('[data-color="purple"]', {hasText: 'OXY'})).toBeVisible();
  });

  test('Owner deletes a project via confirmation dialog and redirects to the projects list', async ({page}) => {
    const t = en.Projects.delete;
    await page.goto('/acme/projects/OXY');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: 'Oxygen Web'})).toBeVisible();

    await main.getByRole('button', {name: t.button}).click();
    const dialog = page.getByRole('alertdialog', {name: t.dialogTitle.replace('{name}', 'Oxygen Web')});
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', {name: t.cancel}).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL('/acme/projects/OXY');

    await main.getByRole('button', {name: t.button}).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', {name: t.confirm}).click();

    await expect(page).toHaveURL('/acme/projects');
    await expect(page.getByRole('main').getByRole('link', {name: 'Oxygen Web'})).toHaveCount(0);
  });

  test('Owner adds, renames, recategorizes, and reorders statuses; Kanban columns and task status picker update', async ({
    page,
  }) => {
    const t = en.Projects.statuses;
    await page.goto('/acme/projects/OXY?view=board');
    const main = page.getByRole('main');
    const board = page.getByRole('list', {name: en.Board.label});
    await expect(board.getByRole('listitem')).toHaveCount(6);

    await main.getByRole('button', {name: t.button}).click();
    const dialog = page.getByRole('dialog', {name: t.dialogTitle});
    await expect(dialog).toBeVisible();

    // Add a custom status
    await dialog.getByRole('textbox', {name: t.fields.newName}).fill('QA Review');
    await dialog.getByRole('button', {name: t.add}).click();
    await expect(dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'QA Review')})).toBeVisible();

    // Rename & recategorize Todo -> Ready (Started)
    await dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'Todo')}).fill('Ready');
    await dialog.getByRole('combobox', {name: t.fields.categoryFor.replace('{name}', 'Todo')}).click();
    await page.getByRole('option', {name: t.categories.started, exact: true}).click();
    await dialog.getByRole('button', {name: t.saveRow.replace('{name}', 'Todo')}).click();
    await expect(dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'Ready')})).toBeVisible();

    // Move Ready up above Backlog
    await dialog.getByRole('button', {name: t.moveUp.replace('{name}', 'Ready')}).click();
    await expect(dialog.getByRole('button', {name: t.moveUp.replace('{name}', 'Ready')})).toBeDisabled();

    await dialog.getByRole('button', {name: t.done, exact: true}).click();
    await expect(dialog).toBeHidden();

    // Kanban columns reflect new order, renamed status, and added status
    const expectedOrder = ['Ready', 'Backlog', 'In Progress', 'In Review', 'Done', 'Canceled', 'QA Review'];
    await expect(board.getByRole('listitem')).toHaveCount(expectedOrder.length);
    const headings = await board.locator('> li h2, > li h3, [role="listitem"] h2, [role="listitem"] h3').allTextContents();
    expect(headings.map((h) => h.trim())).toEqual(expectedOrder);

    // Task status picker in drawer reflects updated statuses
    await board.getByRole('listitem', {name: 'Ready', exact: true}).getByRole('link').first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('combobox', {name: en.TaskDetail.fields.status}).click();
    await expect(page.getByRole('option', {name: 'Ready'})).toBeVisible();
    await expect(page.getByRole('option', {name: 'QA Review'})).toBeVisible();
  });

  test.describe('status deletion with reassignment', () => {
    // First delete attempt on an in-use status returns 409 status_in_use to trigger the inline reassignment picker.
    test.use({allowedConsoleError: /409.*\/api\/workspaces\/acme\/projects\/OXY\/statuses\/todo/});
    test('Owner deletes an unused status directly and deletes an in-use status by reassigning tasks', async ({page}) => {
      const t = en.Projects.statuses;
      await page.goto('/acme/projects/OXY?view=board');
      const main = page.getByRole('main');
      const board = page.getByRole('list', {name: en.Board.label});
      await expect(board.getByRole('listitem')).toHaveCount(6);
      const todoCount = await board.getByRole('listitem', {name: 'Todo', exact: true}).getByRole('link').count();
      const inProgressBefore = await board.getByRole('listitem', {name: 'In Progress', exact: true}).getByRole('link').count();
      expect(todoCount).toBeGreaterThan(0);

      await main.getByRole('button', {name: t.button}).click();
      const dialog = page.getByRole('dialog', {name: t.dialogTitle});
      await expect(dialog).toBeVisible();

      // Add an unused status, then delete it directly
      await dialog.getByRole('textbox', {name: t.fields.newName}).fill('Temp');
      await dialog.getByRole('button', {name: t.add}).click();
      await expect(dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'Temp')})).toBeVisible();
      await dialog.getByRole('button', {name: t.deleteRow.replace('{name}', 'Temp')}).click();
      await expect(dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'Temp')})).toHaveCount(0);

      // Delete Todo (in use) -> inline reassignment prompt appears, pick In Progress and confirm
      await dialog.getByRole('button', {name: t.deleteRow.replace('{name}', 'Todo')}).click();
      const picker = dialog.getByRole('combobox', {name: t.reassign.prompt.replace('{name}', 'Todo')});
      await expect(picker).toBeVisible();
      await picker.click();
      await page.getByRole('option', {name: 'In Progress', exact: true}).click();
      await dialog.getByRole('button', {name: t.reassign.confirm}).click();
      await expect(dialog.getByRole('textbox', {name: t.fields.nameFor.replace('{name}', 'Todo')})).toHaveCount(0);

      await dialog.getByRole('button', {name: t.done, exact: true}).click();
      await expect(dialog).toBeHidden();

      // Kanban loses Todo column and In Progress now includes all reassigned Todo tasks
      await expect(board.getByRole('listitem')).toHaveCount(5);
      await expect(board.getByRole('listitem', {name: 'Todo', exact: true})).toHaveCount(0);
      await expect(board.getByRole('listitem', {name: 'In Progress', exact: true}).getByRole('link')).toHaveCount(
        inProgressBefore + todoCount,
      );
    });
  });

  test.describe('member role', () => {
    test.beforeEach(({page}) => signIn(page, 'u_p2'));
    test('does not show Manage statuses, Edit, or Delete project buttons to Members', async ({page}) => {
      await page.goto('/acme/projects/OXY');
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', {level: 1, name: 'Oxygen Web'})).toBeVisible();
      await expect(main.getByRole('button', {name: en.Projects.statuses.button})).toHaveCount(0);
      await expect(main.getByRole('button', {name: en.Projects.edit.button})).toHaveCount(0);
      await expect(main.getByRole('button', {name: en.Projects.delete.button})).toHaveCount(0);
    });
  });

  test.describe('unknown project', () => {
    // The browser logs the 404 response.
    test.use({allowedConsoleError: /404.*\/api\/workspaces\/acme\/projects\/NOPE\)$/});
    test('shows a not-found state', async ({page}) => {
      await page.goto('/acme/projects/NOPE');
      await expect(page.getByRole('main').getByRole('heading', {name: en.Project.notFoundTitle})).toBeVisible();
    });
  });
});
