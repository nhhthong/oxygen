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

  test.describe('unknown project', () => {
    // The browser logs the 404 response.
    test.use({allowedConsoleError: /404.*\/api\/workspaces\/acme\/projects\/NOPE\)$/});
    test('shows a not-found state', async ({page}) => {
      await page.goto('/acme/projects/NOPE');
      await expect(page.getByRole('main').getByRole('heading', {name: en.Project.notFoundTitle})).toBeVisible();
    });
  });
});
