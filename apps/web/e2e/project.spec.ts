import {TaskList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

test.describe('project page', () => {
  test.beforeEach(({page}) => signIn(page));

  test('lists only the project’s tasks, without a project column, and opens a task in the drawer', async ({page}) => {
    await page.goto('/acme/projects');
    const response = page.waitForResponse((res) => res.url().endsWith('/api/workspaces/acme/tasks?project=OXY'));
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

  test('shows a board with one column per status; drag and the card menu move cards until reload', async ({page}) => {
    const response = page.waitForResponse((res) => res.url().endsWith('/api/workspaces/acme/tasks?project=OXY'));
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

  test.describe('unknown project', () => {
    // The browser logs the 404 response.
    test.use({allowedConsoleError: /404.*\/api\/workspaces\/acme\/projects\/NOPE\)$/});
    test('shows a not-found state', async ({page}) => {
      await page.goto('/acme/projects/NOPE');
      await expect(page.getByRole('main').getByRole('heading', {name: en.Project.notFoundTitle})).toBeVisible();
    });
  });
});
