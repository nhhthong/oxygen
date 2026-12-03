import {TaskList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Home;

test.describe('home chat landing', () => {
  test.beforeEach(({page}) => signIn(page));

  test('shows the prompt box, suggested prompts and my 5 nearest-due tasks', async ({page}) => {
    const responsePromise = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks');
    await page.goto('/acme/home');
    const response = await responsePromise;
    const url = new URL(response.url());
    expect(Object.fromEntries(url.searchParams)).toEqual({assignee: 'me', status: 'open', sort: 'due', limit: '5'});
    const {tasks} = TaskList.parse(await response.json());
    expect(tasks).toHaveLength(5);
    expect(tasks.every((task) => task.assigneeId === 'u_ada' && !['done', 'canceled'].includes(task.status.category))).toBe(true);
    const due = tasks.map((task) => task.dueDate ?? '9999');
    expect(due).toEqual(due.toSorted());

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {name: t.title})).toBeVisible();
    await expect(main.getByText(t.greeting.replace('{name}', 'Ada'))).toBeVisible();
    await expect(main.getByRole('textbox')).toBeVisible();
    const myTasks = main.getByRole('list', {name: t.myTasks.title});
    await expect(myTasks.getByRole('listitem')).toHaveText(tasks.map((task) => new RegExp(task.title)));
  });

  test('a suggested prompt fills the prompt box', async ({page}) => {
    await page.goto('/acme/home');
    const main = page.getByRole('main');
    // The card's content sits over its invisible button; a click on the card surface activates it.
    await main.getByRole('heading', {name: t.suggestions.today.heading}).click();
    await expect(main.getByRole('textbox')).toHaveText(t.suggestions.today.prompt);
  });

  test.describe('unknown workspace', () => {
    // The browser logs every 404 response; this case expects them.
    test.use({allowedConsoleError: /404.*\/api\/workspaces\/nope(\/\w+)?(\?.*)?\)$/});
    test('shows a not-found state', async ({page}) => {
      await page.goto('/nope/home');
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', {name: en.WorkspaceHome.notFoundTitle})).toBeVisible();
      await expect(main.getByRole('link', {name: en.WorkspaceHome.backHome})).toHaveAttribute('href', '/');
    });
  });
});
