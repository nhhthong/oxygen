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
});
