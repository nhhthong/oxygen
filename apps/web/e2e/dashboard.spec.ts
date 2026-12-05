import {DashboardSummary} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Dashboard;
const dashboardResponse = (page: import('@playwright/test').Page, range: string) =>
  page.waitForResponse((res) => res.url().endsWith(`/api/workspaces/acme/dashboard?range=${range}`));

test.describe('dashboard', () => {
  test.beforeEach(({page}) => signIn(page));

  test('charts tasks by status with the counts the API gives', async ({page}) => {
    const response = dashboardResponse(page, '7');
    await page.goto('/acme/dashboard');
    const summary = DashboardSummary.parse(await (await response).json());
    expect(summary.byStatus.reduce((n, s) => n + s.count, 0)).toBe(120);

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 1, name: t.title})).toBeVisible();
    await expect(main.getByRole('img', {name: t.byStatus})).toBeVisible();
    const counts = main.getByRole('list', {name: t.byStatus}).getByRole('listitem');
    await expect(counts).toHaveText(summary.byStatus.map(({category, count}) => `${t.category[category]}: ${count}`));
  });

  test('stat cards follow the range, which stays in the URL', async ({page}) => {
    const week = dashboardResponse(page, '7');
    await page.goto('/acme/dashboard');
    const summary7 = DashboardSummary.parse(await (await week).json());
    const tiles = page.getByRole('main').getByRole('list', {name: t.stats.label});
    const tile = (name: string) => tiles.getByRole('listitem', {name});
    await expect(tile(t.stats.open)).toContainText(String(summary7.stats.open));
    await expect(tile(t.stats.overdue)).toContainText(String(summary7.stats.overdue));
    await expect(tile(t.stats.activeProjects)).toContainText(String(summary7.stats.activeProjects));
    await expect(tile(t.stats.doneInRange.replace('{days}', '7'))).toContainText(String(summary7.stats.doneInRange));

    const month = dashboardResponse(page, '30');
    await page.getByRole('radio', {name: t.range.option.replace('{days}', '30')}).click();
    const summary30 = DashboardSummary.parse(await (await month).json());
    await expect(page).toHaveURL('/acme/dashboard?range=30');
    expect(summary30.stats.doneInRange).toBeGreaterThanOrEqual(summary7.stats.doneInRange);
    await expect(tile(t.stats.doneInRange.replace('{days}', '30'))).toContainText(String(summary30.stats.doneInRange));

    await page.reload();
    await expect(tile(t.stats.doneInRange.replace('{days}', '30'))).toBeVisible();
  });

  test('shows progress per project and open tasks per person from the API', async ({page}) => {
    const response = dashboardResponse(page, '7');
    await page.goto('/acme/dashboard');
    const summary = DashboardSummary.parse(await (await response).json());
    const main = page.getByRole('main');

    const projects = main.getByRole('list', {name: t.projectProgress}).getByRole('listitem');
    await expect(projects).toHaveCount(4);
    for (const p of summary.projects) {
      const bar = main.getByRole('progressbar', {name: t.progressLabel.replace('{name}', p.name)});
      await expect(bar).toHaveAttribute('aria-valuenow', String(p.progress));
    }

    await expect(main.getByRole('img', {name: t.workload})).toBeVisible();
    const people = main.getByRole('list', {name: t.workload}).getByRole('listitem');
    await expect(people).toHaveText(summary.workload.map((w) => `${w.name ?? t.unassigned}: ${w.open}`));
    expect(summary.workload.reduce((n, w) => n + w.open, 0)).toBe(summary.stats.open);
  });

  test('lists recent activity newest first within the range; an entry opens its task', async ({page}) => {
    const week = dashboardResponse(page, '7');
    await page.goto('/acme/dashboard');
    const summary7 = DashboardSummary.parse(await (await week).json());
    const entries = page.getByRole('main').getByRole('list', {name: t.activity}).getByRole('listitem');

    const quarter = dashboardResponse(page, '90');
    await page.getByRole('radio', {name: t.range.option.replace('{days}', '90')}).click();
    const summary90 = DashboardSummary.parse(await (await quarter).json());
    expect(summary90.activity).toHaveLength(20);
    expect(summary7.activity.length).toBeLessThanOrEqual(summary90.activity.length);
    await expect(entries).toHaveCount(20);

    const [first] = summary90.activity;
    await expect(entries.first()).toContainText(`${first!.actorName} ${en.TaskDetail.events[first!.type]}`);
    await expect(entries.first()).toContainText(first!.taskKey);
    const agentEntries = summary90.activity.filter((a) => a.viaAgent).length;
    await expect(entries.filter({hasText: en.TaskDetail.viaAgent})).toHaveCount(agentEntries);

    await entries.first().getByRole('link').click();
    await expect(page).toHaveURL(`/acme/tasks/${first!.taskKey}`);
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('renders consistent headings and clear empty states when metrics are empty', async ({page}) => {
    await page.route('**/api/workspaces/acme/dashboard*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          range: '7',
          stats: {open: 0, overdue: 0, doneInRange: 0, activeProjects: 0},
          byStatus: [
            {category: 'backlog', count: 0},
            {category: 'unstarted', count: 0},
            {category: 'started', count: 0},
            {category: 'done', count: 0},
            {category: 'canceled', count: 0},
          ],
          projects: [],
          workload: [],
          activity: [],
        }),
      }),
    );
    await page.goto('/acme/dashboard');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 2, name: t.byStatus})).toBeVisible();
    await expect(main.getByRole('heading', {level: 2, name: t.projectProgress})).toBeVisible();
    await expect(main.getByRole('heading', {level: 2, name: t.workload})).toBeVisible();
    await expect(main.getByRole('heading', {level: 2, name: t.activity})).toBeVisible();
    await expect(main.getByText(t.noProjects)).toBeVisible();
    await expect(main.getByText(t.noActivity)).toBeVisible();
    await expect(main.getByText(t.noTasks).first()).toBeVisible();
  });
});
