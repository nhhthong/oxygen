import {TaskList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Tasks;
const tasksResponse = (page: import('@playwright/test').Page) =>
  page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks');

test.describe('tasks', () => {
  test.beforeEach(({page}) => signIn(page));

  test('lists tasks with cursor pagination (Load more) and decided columns', async ({page}) => {
    const response = tasksResponse(page);
    await page.goto('/acme/tasks');
    const page1 = TaskList.parse(await (await response).json());
    expect(page1.tasks).toHaveLength(50);
    expect(typeof page1.nextCursor).toBe('string');

    const main = page.getByRole('main');
    // The first header is the select-all checkbox.
    await expect(main.getByRole('columnheader').filter({hasNot: page.getByRole('checkbox')})).toHaveText(Object.values(t.columns).map((h) => new RegExp(h)));
    await expect(main.getByText('50 tasks')).toBeVisible();

    const loadMore = main.getByRole('button', {name: t.loadMore});
    await expect(loadMore).toBeVisible();

    const page2Res = tasksResponse(page);
    await loadMore.click();
    const page2 = TaskList.parse(await (await page2Res).json());
    expect(page2.tasks).toHaveLength(50);
    expect(typeof page2.nextCursor).toBe('string');
    await expect(main.getByText('100 tasks')).toBeVisible();

    const page3Res = tasksResponse(page);
    await loadMore.click();
    const page3 = TaskList.parse(await (await page3Res).json());
    expect(page3.tasks).toHaveLength(20);
    expect(page3.nextCursor).toBeNull();
    await expect(main.getByText('120 tasks')).toBeVisible();
    await expect(loadMore).toHaveCount(0);

    const allTasks = [...page1.tasks, ...page2.tasks, ...page3.tasks];
    expect(new Set(allTasks.map((task) => task.id)).size).toBe(120);
    const first = main.getByRole('row').filter({hasText: allTasks.find((task) => task.key === 'API-1')!.title});
    await expect(first.getByRole('cell').last()).toHaveText('Public API');
  });

  test('My tasks shows only the signed-in user’s tasks', async ({page}) => {
    await page.goto('/acme/tasks');
    const response = page.waitForResponse((res) => {
      const url = new URL(res.url());
      return url.pathname === '/api/workspaces/acme/tasks' && url.searchParams.get('assignee') === 'me';
    });
    await page.getByRole('tab', {name: t.views.mine}).click();
    await expect(page).toHaveURL('/acme/tasks?view=mine');
    const {tasks} = TaskList.parse(await (await response).json());
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((task) => task.assigneeId === 'u_ada')).toBe(true);
    const rows = page.getByRole('main').getByRole('row').filter({has: page.getByRole('cell')});
    await expect(rows).toHaveCount(tasks.length);
    await expect(rows.getByText('Ada Lovelace')).toHaveCount(tasks.length);
  });

  test('priority and search narrow the rows and stay in the URL', async ({page}) => {
    const response = tasksResponse(page);
    await page.goto('/acme/tasks');
    const {tasks} = TaskList.parse(await (await response).json());
    const urgent = tasks.filter((task) => task.priority === 'urgent');
    const word = urgent[0]!.title.split(' ')[1]!;
    const expected = urgent.filter((task) => task.title.toLowerCase().includes(word.toLowerCase()));

    const main = page.getByRole('main');
    const rows = main.getByRole('row').filter({has: page.getByRole('cell')});
    await page.getByRole('combobox', {name: t.filters.priority}).click();
    await page.getByRole('option', {name: t.priority.urgent}).click();
    await expect(page).toHaveURL('/acme/tasks?priority=urgent');
    await expect(rows).toHaveCount(urgent.length);

    // Key by key: a box that reads its value back from the URL would drop keystrokes.
    await page.getByRole('textbox', {name: t.filters.search}).pressSequentially(word);
    await expect(page).toHaveURL(`/acme/tasks?priority=urgent&q=${word}`);
    await expect(rows).toHaveCount(expected.length);
    await expect(main.getByText(`${expected.length} of ${tasks.length} tasks`)).toBeVisible();

    await page.reload();
    await expect(rows).toHaveCount(expected.length);
    await expect(page.getByRole('textbox', {name: t.filters.search})).toHaveValue(word);

    await page.getByRole('textbox', {name: t.filters.search}).fill('zzzz-no-such-task');
    await expect(main.getByText(t.filters.noMatch)).toBeVisible();
  });

  test('groups by status with counts and sorts by due date, both in the URL', async ({page}) => {
    const response = tasksResponse(page);
    await page.goto('/acme/tasks');
    const {tasks} = TaskList.parse(await (await response).json());
    const main = page.getByRole('main');

    await page.getByRole('combobox', {name: t.group.label}).click();
    await page.getByRole('option', {name: t.group.status}).click();
    await expect(page).toHaveURL('/acme/tasks?group=status');
    for (const name of ['Backlog', 'Todo', 'In Progress', 'In Review', 'Done', 'Canceled']) {
      const count = tasks.filter((task) => task.status.name === name).length;
      await expect(main.getByText(`${name} (${count})`, {exact: true})).toBeVisible();
    }

    await page.goto('/acme/tasks');
    const earliest = tasks.reduce((min, task) => (task.dueDate && task.dueDate < min ? task.dueDate : min), '9999');
    const soonest = new RegExp(`^(${tasks.filter((task) => task.dueDate === earliest).map((task) => task.key).join('|')})$`);
    const firstKey = main.getByRole('row').filter({has: page.getByRole('cell')}).first().getByRole('cell').nth(1);
    await main.getByRole('columnheader', {name: t.columns.dueDate}).click();
    await expect(page).toHaveURL('/acme/tasks?sort=dueDate');
    await expect(firstKey).toHaveText(soonest);
    await main.getByRole('columnheader', {name: t.columns.dueDate}).click();
    await expect(page).toHaveURL('/acme/tasks?sort=-dueDate');
    await page.reload();
    await expect(firstKey).not.toHaveText(soonest);
  });

  test('bulk assigns the selected rows until reload', async ({page}) => {
    const response = tasksResponse(page);
    await page.goto('/acme/tasks');
    const {tasks} = TaskList.parse(await (await response).json());
    const picked = tasks.filter((task) => task.assigneeId !== 'u_ada').slice(0, 3);
    const main = page.getByRole('main');
    const row = (key: string) => main.getByRole('row').filter({has: page.getByRole('cell', {name: key, exact: true})});

    for (const task of picked) await main.getByRole('checkbox', {name: `Select ${task.key}`, exact: true}).check();
    await expect(main.getByText('3 selected')).toBeVisible();
    await page.getByRole('combobox', {name: t.bulk.setAssignee}).click();
    await page.getByRole('option', {name: 'Ada Lovelace'}).click();
    for (const task of picked) await expect(row(task.key)).toContainText('Ada Lovelace');
    await expect(main.getByText('3 selected')).toHaveCount(0);

    await page.reload();
    for (const task of picked) await expect(row(task.key)).not.toContainText('Ada Lovelace');
  });

  test('saves, applies, and deletes a saved task filter view', async ({page}) => {
    const response = tasksResponse(page);
    await page.goto('/acme/tasks');
    const {tasks} = TaskList.parse(await (await response).json());
    const urgent = tasks.filter((task) => task.priority === 'urgent');
    const main = page.getByRole('main');

    // Set priority=urgent and group=status
    await page.getByRole('combobox', {name: t.filters.priority}).click();
    await page.getByRole('option', {name: t.priority.urgent}).click();
    await page.getByRole('combobox', {name: t.group.label}).click();
    await page.getByRole('option', {name: t.group.status}).click();
    await expect(page).toHaveURL('/acme/tasks?priority=urgent&group=status');

    // Save the current view
    await main.getByRole('button', {name: t.savedViews.save}).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', {name: t.savedViews.name}).fill('Urgent grouped');
    await dialog.getByRole('button', {name: t.savedViews.confirm}).click();
    await expect(dialog).toHaveCount(0);

    const viewButton = main.getByRole('button', {name: 'Urgent grouped', exact: true});
    await expect(viewButton).toBeVisible();

    // Change filter to a different priority
    await page.getByRole('combobox', {name: t.filters.priority}).click();
    await page.getByRole('option', {name: t.priority.high}).click();
    await expect(page).toHaveURL('/acme/tasks?priority=high&group=status');

    // One-click apply restores priority=urgent & group=status
    await viewButton.click();
    await expect(page).toHaveURL('/acme/tasks?priority=urgent&group=status');
    await expect(main.getByText(`${urgent.length} of ${tasks.length} tasks`)).toBeVisible();

    // Delete the saved view
    await main.getByRole('button', {name: 'Delete view Urgent grouped'}).click();
    await expect(viewButton).toHaveCount(0);
  });

  test('manages workspace labels in Settings', async ({page}) => {
    const lt = en.Settings.labels;
    await page.goto('/acme/settings/labels');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', {name: lt.title})).toBeVisible();
    await expect(main.getByText('bug', {exact: true})).toBeVisible();

    // Add label
    await main.getByRole('button', {name: lt.add}).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', {name: lt.fields.name}).fill('release');
    await dialog.getByRole('combobox', {name: lt.fields.color}).click();
    await page.getByRole('option', {name: lt.colors.success}).click();
    await dialog.getByRole('button', {name: lt.add}).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByText('release', {exact: true})).toBeVisible();

    // Edit label
    const releaseRow = main.getByRole('row').filter({hasText: 'release'});
    await releaseRow.getByRole('button', {name: lt.edit}).click();
    await dialog.getByRole('textbox', {name: lt.fields.name}).fill('shipped');
    await dialog.getByRole('button', {name: lt.save}).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByText('shipped', {exact: true})).toBeVisible();

    // Delete label
    const shippedRow = main.getByRole('row').filter({hasText: 'shipped'});
    await shippedRow.getByRole('button', {name: lt.delete}).click();
    const confirmDialog = page.getByRole('alertdialog');
    await confirmDialog.getByRole('button', {name: lt.delete}).click();
    await expect(main.getByText('shipped', {exact: true})).toHaveCount(0);
  });
});
