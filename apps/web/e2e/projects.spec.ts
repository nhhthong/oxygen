import {ProjectList} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Projects;

test.describe('projects', () => {
  test.beforeEach(({page}) => signIn(page));

  test('table lists every project with lead, progress, open tasks, status and end date', async ({page}) => {
    const responsePromise = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/projects');
    await page.goto('/acme/projects');
    const {projects} = ProjectList.parse(await (await responsePromise).json());
    expect(projects).toHaveLength(4);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {name: t.title})).toBeVisible();
    const headers = main.getByRole('columnheader');
    await expect(headers).toHaveText(Object.values(t.columns).map((h) => new RegExp(h)));
    const rows = main.getByRole('row').filter({has: page.getByRole('cell')});
    await expect(rows).toHaveCount(4);

    const oxy = projects.find((p) => p.key === 'OXY')!;
    const row = rows.filter({hasText: 'Oxygen Web'});
    await expect(row.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(oxy.progress));
    await expect(row.getByRole('cell').nth(3)).toHaveText(String(oxy.openTasks));
    await expect(row).toContainText(t.status[oxy.status]);
    await expect(row.getByRole('cell').nth(1)).not.toHaveText(t.noLead);

    await row.getByRole('link', {name: 'Oxygen Web'}).click();
    await expect(page).toHaveURL('/acme/projects/OXY');
  });

  test('grid shows a card per project; the status filter narrows; both stay in the URL', async ({page}) => {
    const responsePromise = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/projects');
    await page.goto('/acme/projects');
    const {projects} = ProjectList.parse(await (await responsePromise).json());
    const main = page.getByRole('main');

    await main.getByRole('radio', {name: t.views.grid}).click();
    await expect(page).toHaveURL('/acme/projects?view=grid');
    const cards = main.getByRole('list', {name: t.title}).getByRole('listitem');
    await expect(cards).toHaveCount(4);

    await page.getByRole('combobox', {name: t.filterStatus}).click();
    await page.getByRole('option', {name: t.status.paused}).click();
    await expect(page).toHaveURL('/acme/projects?view=grid&status=paused');
    const paused = projects.filter((p) => p.status === 'paused');
    await expect(cards).toHaveCount(paused.length);
    for (const p of paused) await expect(cards.getByRole('heading', {name: p.name})).toBeVisible();

    await page.reload();
    await expect(cards).toHaveCount(paused.length);
    await cards.first().getByRole('heading').click();
    await expect(page).toHaveURL(`/acme/projects/${paused[0]!.key}`);
  });

  test.describe('new project', () => {
    // The browser logs the expected 409 for a taken key.
    test.use({allowedConsoleError: /409.*\/api\/workspaces\/acme\/projects\)$/});

    test('creates a project that shows in the table and the side nav until reload; a taken key is refused', async ({page}) => {
      await page.goto('/acme/projects');
      const main = page.getByRole('main');
      await main.getByRole('button', {name: t.create.newProject}).click();
      const dialog = page.getByRole('dialog', {name: t.create.dialogTitle});
      await dialog.getByRole('textbox', {name: t.create.fields.name}).fill('Design');
      const key = dialog.getByRole('textbox', {name: t.create.fields.key});
      await expect(key).toHaveValue('DES');

      await key.fill('OXY');
      await dialog.getByRole('button', {name: t.create.create}).click();
      await expect(dialog.getByText(t.create.errors.keyTaken.replace('{key}', 'OXY')).first()).toBeVisible();

      await key.fill('DSN');
      await dialog.getByRole('button', {name: t.create.create}).click();
      await expect(dialog).toHaveCount(0);
      await expect(main.getByRole('row').filter({hasText: 'Design'})).toContainText(t.status.active);
      await expect(main.getByText('5 projects')).toBeVisible();
      await expect(page.getByRole('navigation').getByRole('link', {name: 'Design'})).toBeVisible();

      await page.reload();
      await expect(main.getByText('4 projects')).toBeVisible();
      await expect(main.getByRole('row').filter({hasText: 'Design'})).toHaveCount(0);
    });
  });

  test('creates a private project and manages its project members in Edit project', async ({page}) => {
    await page.goto('/acme/projects');
    const main = page.getByRole('main');
    await main.getByRole('button', {name: t.create.newProject}).click();
    const createDialog = page.getByRole('dialog', {name: t.create.dialogTitle});
    await createDialog.getByRole('textbox', {name: t.create.fields.name}).fill('Secret Ops');
    await createDialog.getByRole('textbox', {name: t.create.fields.key}).fill('SEC');
    await createDialog.getByRole('combobox', {name: t.create.fields.visibility}).click();
    await page.getByRole('option', {name: t.visibility.private}).click();
    await createDialog.getByRole('button', {name: t.create.create}).click();
    await expect(createDialog).toHaveCount(0);

    await main.getByRole('link', {name: 'Secret Ops'}).click();
    await expect(page).toHaveURL('/acme/projects/SEC');
    await expect(main.getByText(t.visibility.private)).toBeVisible();

    // Open Edit project and add + remove a workspace member
    await main.getByRole('button', {name: t.edit.button}).click();
    const editDialog = page.getByRole('dialog', {name: t.edit.dialogTitle});
    await expect(editDialog.getByText(t.edit.members.heading)).toBeVisible();

    await editDialog.getByRole('combobox', {name: t.edit.members.selectLabel}).click();
    const firstOption = page.getByRole('option').first();
    const optionText = (await firstOption.textContent()) ?? '';
    const memberName = optionText.split(' (')[0]!;
    await firstOption.click();
    await editDialog.getByRole('button', {name: t.edit.members.add}).click();

    const removeBtn = editDialog.getByRole('button', {
      name: t.edit.members.remove.replace('{name}', memberName),
    });
    await expect(removeBtn).toBeVisible();

    await removeBtn.click();
    await expect(removeBtn).toHaveCount(0);

    // Toggle visibility back to Workspace and save
    await editDialog.getByRole('combobox', {name: t.edit.fields.visibility}).click();
    await page.getByRole('option', {name: t.visibility.workspace}).click();
    await editDialog.getByRole('button', {name: t.edit.save}).click();
    await expect(editDialog).toHaveCount(0);
    await expect(main.getByText(t.visibility.private)).toHaveCount(0);
  });
});
