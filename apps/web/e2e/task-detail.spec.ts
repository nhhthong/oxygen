import {TaskDetail} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.TaskDetail;

test.describe('task detail page', () => {
  test.beforeEach(({page}) => signIn(page));

  test('direct URL shows description, attachments, activity and properties', async ({page}) => {
    const response = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks/OXY-1');
    await page.goto('/acme/tasks/OXY-1');
    const detail = TaskDetail.parse(await (await response).json());

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: detail.task.title})).toBeVisible();
    await expect(main.getByRole('heading', {name: t.description})).toBeVisible();
    await expect(main.getByText(detail.task.description.slice(0, 30))).toBeVisible();
    await expect(main.getByRole('heading', {name: t.activity})).toBeVisible();
    await expect(main.getByRole('list').last().getByRole('listitem')).toHaveCount(detail.activity.length);
    const details = page.getByRole('complementary');
    await expect(details.getByRole('combobox', {name: t.fields.status})).toContainText(detail.task.status.name);
    await expect(details.getByRole('combobox', {name: t.fields.priority})).toContainText(en.Tasks.priority[detail.task.priority]);

    await main.locator('input[type=file]').setInputFiles({name: 'spec.txt', mimeType: 'text/plain', buffer: Buffer.from('hi')});
    await expect(main.getByRole('link', {name: 'spec.txt'})).toBeVisible();
  });

  test('edits the title, description, priority and labels, and adds a comment', async ({page}) => {
    await page.goto('/acme/tasks/OXY-1');
    const main = page.getByRole('main');
    const details = page.getByRole('complementary');

    await main.getByRole('button', {name: t.editTitle}).click();
    await main.getByLabel(t.titleLabel).fill('Renamed task');
    await main.getByLabel(t.titleLabel).press('Enter');
    await expect(main.getByRole('heading', {level: 1, name: 'Renamed task'})).toBeVisible();

    await main.getByRole('button', {name: t.editDescription}).click();
    await main.getByRole('textbox', {name: t.description}).fill('A new description');
    await main.getByRole('button', {name: t.save, exact: true}).click();
    await expect(main.getByText('A new description')).toBeVisible();
    // Clicking the text opens the editor again.
    await main.getByText('A new description').click();
    await expect(main.getByRole('textbox', {name: t.description})).toHaveValue('A new description');
    await main.getByRole('button', {name: t.cancel}).click();

    await details.getByRole('combobox', {name: t.fields.priority}).click();
    await page.getByRole('option', {name: en.Tasks.priority.urgent}).click();
    await expect(details.getByRole('combobox', {name: t.fields.priority})).toContainText(en.Tasks.priority.urgent);

    await details.getByLabel(t.fields.labels).fill('alpha, beta');
    await details.getByLabel(t.fields.labels).press('Enter');
    await expect(details.getByRole('button', {name: t.save, exact: true})).toHaveCount(0);

    await main.getByRole('textbox', {name: t.commentLabel}).fill('First comment from the UI');
    await main.getByRole('button', {name: t.comment, exact: true}).click();
    await expect(main.getByRole('list').last().getByText('First comment from the UI')).toBeVisible();
  });

  test.describe('unknown key', () => {
    // The browser logs the 404 response.
    test.use({allowedConsoleError: /404.*\/api\/workspaces\/acme\/tasks\/OXY-9999\)$/});
    test('shows a not-found state', async ({page}) => {
      await page.goto('/acme/tasks/OXY-9999');
      await expect(page.getByRole('main').getByRole('heading', {name: t.notFoundTitle})).toBeVisible();
    });
  });
});

test.describe('task drawer', () => {
  test.beforeEach(({page}) => signIn(page));

  test('a task opened from the list shows in a drawer with its own URL', async ({page}) => {
    await page.goto('/acme/tasks');
    const main = page.getByRole('main');
    const link = main.getByRole('link').first();
    const title = (await link.textContent())!;
    await link.click();
    await expect(page).toHaveURL(/\/acme\/tasks\/[A-Z]+-\d+$/);
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('heading', {level: 1, name: title})).toBeVisible();
    // The list stays underneath.
    await expect(main.getByRole('heading', {name: en.Tasks.title})).toBeAttached();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL('/acme/tasks');

    // Reloading the drawer's URL gives the full page.
    await link.click();
    await expect(drawer).toBeVisible();
    await page.reload();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('heading', {level: 1, name: title})).toBeVisible();
  });

  test('navigating elsewhere closes the drawer', async ({page}) => {
    await page.goto('/acme/tasks');
    await page.getByRole('main').getByRole('link').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goto('/acme/projects');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
