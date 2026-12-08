import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

test.describe('cycles lifecycle, task assignment, and rollover', () => {
  test.beforeEach(({page}) => signIn(page));

  test('lists cycles, creates a cycle, assigns a task to it, and rolls over incomplete tasks on complete', async ({page}) => {
    await page.goto('/acme/projects/OXY');
    await page.getByRole('tab', {name: en.Project.views.cycles}).click();
    await expect(page).toHaveURL('/acme/projects/OXY?view=cycles');

    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 3, name: 'Sprint 1'})).toBeVisible();
    await expect(main.getByRole('heading', {level: 3, name: 'Sprint 2'})).toBeVisible();

    // Active cycle (Sprint 2) analytics panel renders stats, burndown chart, and velocity chart
    const sprint2Analytics = main.getByRole('region', {
      name: en.Cycles.analytics.heading.replace('{name}', 'Sprint 2'),
    });
    await expect(sprint2Analytics).toBeVisible();
    await expect(sprint2Analytics.getByRole('heading', {name: en.Cycles.analytics.tasksCompleted})).toBeVisible();
    await expect(sprint2Analytics.getByRole('heading', {name: en.Cycles.analytics.estimateCompleted})).toBeVisible();
    await expect(sprint2Analytics.getByRole('img', {name: en.Cycles.analytics.burndownTitle})).toBeVisible();
    await expect(sprint2Analytics.getByRole('img', {name: en.Cycles.analytics.velocityTitle})).toBeVisible();

    // Switching analytics to Sprint 1 updates the analytics panel
    const sprint1Row = main.getByRole('listitem').filter({has: page.getByRole('heading', {name: 'Sprint 1'})});
    await sprint1Row.getByRole('button', {name: en.Cycles.analyticsButton}).click();
    const sprint1Analytics = main.getByRole('region', {
      name: en.Cycles.analytics.heading.replace('{name}', 'Sprint 1'),
    });
    await expect(sprint1Analytics).toBeVisible();
    await expect(sprint1Analytics.getByRole('img', {name: en.Cycles.analytics.burndownTitle})).toBeVisible();

    // Create Sprint 3
    await main.getByRole('button', {name: en.Cycles.newButton}).click();
    const createDialog = page.getByRole('dialog');
    await expect(createDialog).toBeVisible();
    await createDialog.getByLabel(en.Cycles.create.nameLabel).fill('Sprint 3');
    await createDialog.getByLabel(en.Cycles.create.descriptionLabel).fill('Rollover target sprint');
    await createDialog.getByRole('button', {name: en.Cycles.create.submit}).click();
    await expect(createDialog).toBeHidden();
    await expect(main.getByRole('heading', {level: 3, name: 'Sprint 3'})).toBeVisible();

    // Complete Sprint 2 and roll over incomplete tasks to Sprint 3
    const sprint2Row = main.getByRole('listitem').filter({has: page.getByRole('heading', {name: 'Sprint 2'})});
    await sprint2Row.getByRole('button', {name: en.Cycles.complete.button}).click();
    const completeDialog = page.getByRole('dialog');
    await expect(completeDialog).toBeVisible();
    await completeDialog.getByRole('combobox', {name: en.Cycles.complete.rolloverLabel}).click();
    await page.getByRole('option', {name: 'Sprint 3'}).click();
    await completeDialog.getByRole('button', {name: en.Cycles.complete.confirm}).click();
    await expect(completeDialog).toBeHidden();

    // Verify completion banner and updated Sprint 3 task count
    await expect(main.getByText(/Sprint 2 completed\. Rolled over \d+ incomplete tasks\./)).toBeVisible();
    const sprint3Row = main.getByRole('listitem').filter({has: page.getByRole('heading', {name: 'Sprint 3'})});
    await expect(sprint3Row.getByText(/0\/[1-9]\d* tasks done/)).toBeVisible();

    // Navigate client-side to a task detail drawer and assign it to Sprint 3
    await page.getByRole('tab', {name: en.Project.views.list}).click();
    await main.getByRole('link').first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    const cycleSelect = drawer.getByRole('combobox', {name: en.TaskDetail.fields.cycle});
    await expect(cycleSelect).toBeVisible();
    const patchDone = page.waitForResponse(
      (res) => res.url().includes('/api/workspaces/acme/tasks/OXY-') && res.request().method() === 'PATCH',
    );
    await cycleSelect.click();
    await page.getByRole('option', {name: 'Sprint 3'}).click();
    const patchRes = await patchDone;
    expect(patchRes.status()).toBe(200);
  });
});
