import {DashboardSummary} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Dashboard;

test.describe('dashboard', () => {
  test.beforeEach(({page}) => signIn(page));

  test('charts tasks by status with the counts the API gives', async ({page}) => {
    const response = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/dashboard');
    await page.goto('/acme/dashboard');
    const summary = DashboardSummary.parse(await (await response).json());
    expect(summary.byStatus.reduce((n, s) => n + s.count, 0)).toBe(120);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: t.title})).toBeVisible();
    await expect(main.getByRole('img', {name: t.byStatus})).toBeVisible();
    const counts = main.getByRole('list', {name: t.byStatus}).getByRole('listitem');
    await expect(counts).toHaveText(summary.byStatus.map(({category, count}) => `${t.category[category]}: ${count}`));
  });
});
