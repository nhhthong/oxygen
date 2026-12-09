import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

test.describe('project timeline view', () => {
  test.beforeEach(({page}) => signIn(page));

  test('plots cycles and scheduled tasks, lists unscheduled, and navigates the window', async ({page}) => {
    await page.goto('/acme/projects/OXY');
    await page.getByRole('tab', {name: en.Project.views.timeline}).click();
    await expect(page).toHaveURL('/acme/projects/OXY?view=timeline');

    const main = page.getByRole('main');
    const cycles = main.getByRole('region', {name: en.Timeline.cyclesHeading});
    await expect(cycles.getByText('Sprint 2')).toBeVisible();

    const scheduled = main.getByRole('region', {name: en.Timeline.scheduledHeading});
    await expect(scheduled.getByRole('link').first()).toBeVisible();
    await expect(main.getByRole('region', {name: en.Timeline.unscheduledHeading})).toBeVisible();

    const range = main.getByRole('heading', {level: 2});
    const before = await range.textContent();
    await main.getByRole('button', {name: en.Timeline.next}).click();
    await expect(range).not.toHaveText(before ?? '');
    await main.getByRole('button', {name: en.Timeline.today}).click();
    await expect(range).toHaveText(before ?? '');

    const link = scheduled.getByRole('link').first();
    await link.click();
    await expect(page).toHaveURL(/\/acme\/tasks\/OXY-\d+/);
  });
});
