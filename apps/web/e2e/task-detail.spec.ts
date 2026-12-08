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
    await expect(main.getByRole('heading', {name: en.Tasks.title, exact: true})).toBeAttached();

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

  test('deletes a task from the board drawer after confirming and removes it with no 404', async ({page}) => {
    await page.goto('/acme/projects/OXY?view=board');
    const cardLink = page.getByRole('main').getByRole('link').first();
    const title = (await cardLink.textContent())!;
    await cardLink.click();

    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('heading', {level: 1, name: title})).toBeVisible();
    await drawer.getByRole('button', {name: t.delete}).click();

    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', {name: t.cancel}).click();
    await expect(confirm).toBeHidden();
    await expect(drawer).toBeVisible();

    await drawer.getByRole('button', {name: t.delete}).click();
    await page.getByRole('alertdialog').getByRole('button', {name: t.delete}).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL('/acme/projects/OXY?view=board');
    await expect(page.getByRole('main').getByRole('link', {name: title})).toHaveCount(0);
  });
});

test.describe('task deletion from page and role checks', () => {
  test('owner deletes a task from the page after confirming and list updates with no 404', async ({page}) => {
    await signIn(page);
    await page.goto('/acme/tasks/OXY-1');
    const main = page.getByRole('main');
    const heading = (await main.getByRole('heading', {level: 1}).textContent())!;

    await page.getByRole('button', {name: t.delete}).click();
    await page.getByRole('alertdialog').getByRole('button', {name: t.delete}).click();

    await expect(page).toHaveURL('/acme/tasks');
    await expect(page.getByRole('main').getByRole('link', {name: heading})).toHaveCount(0);
  });

  test('member sees Delete only on tasks they created', async ({page}) => {
    await signIn(page, 'u_p2');
    // Create a task as member u_p2 -> Delete is shown
    await page.goto('/acme/home');
    await page.getByRole('button', {name: en.Shell.quickCreate.button}).click();
    const createDialog = page.getByRole('dialog', {name: en.Shell.quickCreate.title});
    await createDialog.getByRole('textbox', {name: en.Shell.quickCreate.taskTitle}).fill('Member owned task');
    await createDialog.getByRole('button', {name: en.Shell.quickCreate.create}).click();
    await expect(page.getByRole('dialog').getByRole('button', {name: t.delete})).toBeVisible();

    // Find a task not created by u_p2 -> Delete button is hidden
    const listRes = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks');
    await page.goto('/acme/tasks');
    const {tasks} = (await (await listRes).json()) as {tasks: Array<{key: string; creatorId: string}>};
    const othersTask = tasks.find((task) => task.creatorId !== 'u_p2')!;
    await page.goto(`/acme/tasks/${othersTask.key}`);
    await expect(page.getByRole('main').getByRole('heading', {level: 1})).toBeVisible();
    await expect(page.getByRole('button', {name: t.delete})).toHaveCount(0);
  });
});

test.describe('comment and attachment mutations (T-67)', () => {
  test('edits and removes a comment and removes an uploaded attachment', async ({page}) => {
    await signIn(page);
    await page.goto('/acme/tasks/OXY-1');
    const main = page.getByRole('main');

    // Add a new comment
    await main.getByRole('textbox', {name: t.commentLabel}).fill('Original comment body');
    await main.getByRole('button', {name: t.comment, exact: true}).click();
    const list = main.getByRole('list').last();
    const commentItem = list.getByRole('listitem').filter({hasText: 'Original comment body'});
    await expect(commentItem).toBeVisible();

    // Edit inline and save
    await commentItem.getByRole('button', {name: t.editComment, exact: true}).click();
    const editingItem = list.getByRole('listitem').filter({has: page.getByRole('textbox', {name: t.commentEditLabel})});
    await editingItem.getByRole('textbox', {name: t.commentEditLabel}).fill('Updated comment body');
    await editingItem.getByRole('button', {name: t.save, exact: true}).click();
    const updatedItem = list.getByRole('listitem').filter({hasText: 'Updated comment body'});
    await expect(updatedItem).toBeVisible();
    await expect(updatedItem.getByText(`(${t.commentEdited})`)).toBeVisible();

    // Remove the comment
    await updatedItem.getByRole('button', {name: t.removeComment, exact: true}).click();
    await expect(list.getByText('Updated comment body')).toHaveCount(0);

    // Upload an attachment and then remove it
    await main.locator('input[type=file]').setInputFiles({name: 'remove-me.txt', mimeType: 'text/plain', buffer: Buffer.from('bye')});
    const attLink = main.getByRole('link', {name: 'remove-me.txt'});
    await expect(attLink).toBeVisible();
    await attLink.locator('..').getByRole('button', {name: t.removeAttachment, exact: true}).click();
    await expect(main.getByRole('link', {name: 'remove-me.txt'})).toHaveCount(0);
  });

  test('member sees comment edit/remove only on own comments and attachment remove on own uploads', async ({page}) => {
    await signIn(page, 'u_p2');
    const detailRes = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks/OXY-1');
    await page.goto('/acme/tasks/OXY-1');
    const detail = TaskDetail.parse(await (await detailRes).json());
    const main = page.getByRole('main');
    const list = main.getByRole('list').last();

    // Existing comments authored by others have no Edit or Remove buttons for member u_p2
    const foreignComment = detail.comments.find((c) => c.authorId !== 'u_p2');
    if (foreignComment) {
      const foreignItem = list.getByRole('listitem').filter({hasText: foreignComment.body});
      await expect(foreignItem).toBeVisible();
      await expect(foreignItem.getByRole('button', {name: t.editComment, exact: true})).toHaveCount(0);
      await expect(foreignItem.getByRole('button', {name: t.removeComment, exact: true})).toHaveCount(0);
    }

    // Member's own comment shows Edit and Remove
    await main.getByRole('textbox', {name: t.commentLabel}).fill('Member u_p2 own comment');
    await main.getByRole('button', {name: t.comment, exact: true}).click();
    const ownItem = list.getByRole('listitem').filter({hasText: 'Member u_p2 own comment'});
    await expect(ownItem.getByRole('button', {name: t.editComment, exact: true})).toBeVisible();
    await expect(ownItem.getByRole('button', {name: t.removeComment, exact: true})).toBeVisible();

    // Member's own uploaded attachment shows Remove
    await main.locator('input[type=file]').setInputFiles({name: 'member-file.txt', mimeType: 'text/plain', buffer: Buffer.from('ok')});
    const attLink = main.getByRole('link', {name: 'member-file.txt'});
    await expect(attLink).toBeVisible();
    await expect(attLink.locator('..').getByRole('button', {name: t.removeAttachment, exact: true})).toBeVisible();
  });
});

test.describe('task estimates and watchers (T-68)', () => {
  test('edits and clears effort estimate and toggles watch/unwatch with watcher count', async ({page}) => {
    await signIn(page);
    const detailRes = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/workspaces/acme/tasks/OXY-1');
    await page.goto('/acme/tasks/OXY-1');
    const initial = TaskDetail.parse(await (await detailRes).json());
    const details = page.getByRole('complementary');

    // Invalid estimate shows inline validation error and hides Save
    const estimateInput = details.getByLabel(t.fields.estimate);
    await estimateInput.fill('1001');
    await expect(details.getByText(t.estimateInvalid)).toBeVisible();
    await expect(details.getByRole('button', {name: t.save, exact: true})).toHaveCount(0);

    // Valid estimate saves on Enter
    await estimateInput.fill('5');
    await estimateInput.press('Enter');
    await expect(details.getByRole('button', {name: t.save, exact: true})).toHaveCount(0);
    await expect(estimateInput).toHaveValue('5');

    // Clear estimate back to empty (null)
    await estimateInput.fill('');
    await estimateInput.press('Enter');
    await expect(details.getByRole('button', {name: t.save, exact: true})).toHaveCount(0);
    await expect(estimateInput).toHaveValue('');

    // Watch / Watching toggle updates label and watcher count
    const initiallyWatching = initial.watcherIds.includes('u_ada');
    const initialCount = initial.watcherIds.length;
    const initialButtonLabel = initiallyWatching ? t.watching : t.watch;
    const toggledButtonLabel = initiallyWatching ? t.watch : t.watching;
    const toggledCount = initiallyWatching ? initialCount - 1 : initialCount + 1;

    await expect(details.getByRole('button', {name: initialButtonLabel, exact: true})).toBeVisible();
    await expect(details.getByText(String(initialCount), {exact: true})).toBeVisible();

    await details.getByRole('button', {name: initialButtonLabel, exact: true}).click();
    await expect(details.getByRole('button', {name: toggledButtonLabel, exact: true})).toBeVisible();
    await expect(details.getByText(String(toggledCount), {exact: true})).toBeVisible();

    await details.getByRole('button', {name: toggledButtonLabel, exact: true}).click();
    await expect(details.getByRole('button', {name: initialButtonLabel, exact: true})).toBeVisible();
    await expect(details.getByText(String(initialCount), {exact: true})).toBeVisible();
  });
});

test.describe('subtasks and progress rollup (T-69)', () => {
  test('adds subtasks inline, toggles completion with rollup on detail and Kanban board, and enforces 1-level depth in UI', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/acme/projects/OXY?view=board');
    const oxy1Card = page.locator('[data-task="OXY-1"]');
    await expect(oxy1Card).toBeVisible();
    await oxy1Card.getByRole('link').click();

    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('heading', {name: t.subtasks})).toBeVisible();
    await expect(drawer.getByText('0/0', {exact: true})).toBeVisible();

    // Add two subtasks inline
    const subtaskInput = drawer.getByLabel(t.subtaskTitleLabel);
    await subtaskInput.fill('Subtask alpha');
    await drawer.getByRole('button', {name: t.addSubtask, exact: true}).click();
    const subtasksList = drawer.getByRole('list', {name: t.subtasks});
    await expect(subtasksList.getByRole('link', {name: 'Subtask alpha'})).toBeVisible();
    await expect(drawer.getByText('0/1', {exact: true})).toBeVisible();

    await subtaskInput.fill('Subtask beta');
    await subtaskInput.press('Enter');
    await expect(subtasksList.getByRole('link', {name: 'Subtask beta'})).toBeVisible();
    await expect(drawer.getByText('0/2', {exact: true})).toBeVisible();

    // Toggle first subtask to done -> progress becomes 1/2
    const alphaRow = subtasksList.getByRole('listitem').filter({hasText: 'Subtask alpha'});
    await alphaRow.getByRole('checkbox').click();
    await expect(drawer.getByText('1/2', {exact: true})).toBeVisible();

    // Close drawer -> Kanban board card for OXY-1 shows 1/2 progress badge
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(oxy1Card.getByText('1/2', {exact: true})).toBeVisible();

    // Re-open OXY-1 drawer and click into Subtask alpha -> Subtask indicator shown, Add subtask hidden (D-14)
    await oxy1Card.getByRole('link').click();
    await expect(drawer.getByRole('list', {name: t.subtasks}).getByRole('link', {name: 'Subtask alpha'})).toBeVisible();
    await drawer.getByRole('list', {name: t.subtasks}).getByRole('link', {name: 'Subtask alpha'}).click();
    await expect(drawer.getByRole('heading', {level: 1, name: 'Subtask alpha'})).toBeVisible();
    await expect(drawer.getByText(t.subtaskIndicator, {exact: true})).toBeVisible();
    await expect(drawer.getByRole('heading', {name: t.subtasks})).toHaveCount(0);
    await expect(drawer.getByRole('button', {name: t.addSubtask})).toHaveCount(0);
  });
});

test.describe('acyclic task dependencies (T-70)', () => {
  // Cycle rejection intentionally returns 409 Conflict.
  test.use({allowedConsoleError: /409.*\/api\/workspaces\/acme\/tasks\/OXY-\d+\/dependencies/});

  test('links tasks, shows Blocked badge on Kanban and TaskDetail, rejects cycles, and removes links', async ({page}) => {
    await signIn(page);
    await page.goto('/acme/projects/OXY?view=board');

    const oxy1Card = page.locator('[data-task="OXY-1"]');
    const oxy2Card = page.locator('[data-task="OXY-2"]');
    await expect(oxy1Card).toBeVisible();
    await expect(oxy2Card).toBeVisible();

    // Open OXY-1 drawer and add "OXY-1 blocks OXY-2"
    await oxy1Card.getByRole('link').click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('heading', {name: t.dependencies})).toBeVisible();

    const targetInput = drawer.getByLabel(t.dependencyTargetLabel);
    await targetInput.fill('OXY-2');
    await drawer.getByRole('button', {name: t.addDependency, exact: true}).click();

    const depsList = drawer.getByRole('list', {name: t.dependencies});
    await expect(depsList.getByText('OXY-2', {exact: true})).toBeVisible();

    // Close drawer -> OXY-2 card on Kanban board shows Blocked badge
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(oxy2Card.getByText(en.Board.blocked, {exact: true})).toBeVisible();

    // Open OXY-2 drawer -> Blocked badge in header and OXY-1 listed under Blocked by
    await oxy2Card.getByRole('link').click();
    await expect(drawer.getByText(t.blockedBadge, {exact: true})).toBeVisible();
    await expect(drawer.getByRole('list', {name: t.dependencies}).getByText('OXY-1', {exact: true})).toBeVisible();

    // Attempt cyclic link "OXY-2 blocks OXY-1" -> cycle error banner shown
    await drawer.getByLabel(t.dependencyTargetLabel).fill('OXY-1');
    await drawer.getByRole('button', {name: t.addDependency, exact: true}).click();
    await expect(drawer.getByText(t.dependencyCycleError)).toBeVisible();

    // Remove the blocking dependency -> Blocked badge disappears from drawer and Kanban card
    const depRow = drawer.getByRole('list', {name: t.dependencies}).getByRole('listitem').filter({hasText: 'OXY-1'});
    await depRow.getByRole('button', {name: t.removeDependency, exact: true}).click();
    await expect(drawer.getByText(t.dependenciesEmpty)).toBeVisible();
    await expect(drawer.getByText(t.blockedBadge, {exact: true})).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(oxy2Card.getByText(en.Board.blocked, {exact: true})).toHaveCount(0);
  });
});
