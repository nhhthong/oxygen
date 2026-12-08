import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Inbox;
const tShell = en.Shell;

test.describe('notification inbox', () => {
  test.beforeEach(({page}) => signIn(page));

  test('navigates from sidebar with unread badge, filters All / Unread, marks single read, and links to task', async ({
    page,
  }) => {
    await page.goto('/acme/home');

    const nav = page.getByRole('navigation').filter({has: page.getByRole('link', {name: tShell.nav.home})});
    const inboxLink = nav.getByRole('link', {name: new RegExp(`^${tShell.nav.inbox}`)});
    await expect(inboxLink).toBeVisible();
    await expect(inboxLink).toContainText('2');

    await inboxLink.click();
    await expect(page).toHaveURL('/acme/inbox');
    await expect(page.getByRole('main').getByRole('heading', {name: t.title})).toBeVisible();

    const list = page.getByRole('list', {name: t.listLabel});
    const items = list.getByRole('listitem');
    await expect(items).toHaveCount(3);
    await expect(list).toContainText(t.viaAgent);

    // Filter to Unread tab -> 2 unread notifications
    await page.getByRole('tab', {name: new RegExp(`^${t.tabs.unread}`)})
      .click();
    await expect(items).toHaveCount(2);

    // Mark first unread notification as read -> badge decrements to 1, Unread tab has 1 item
    await items.first().getByRole('button', {name: t.markRead}).click();
    await expect(items).toHaveCount(1);
    await expect(inboxLink).toContainText('1');

    // Click the remaining unread notification's task link -> navigates to task detail and marks it read
    const taskLink = items.first().getByRole('link').first();
    await taskLink.click();
    await expect(page).toHaveURL(/\/acme\/tasks\/[A-Z]+-\d+$/);

    // Sidebar unread badge disappears once the last unread notification was opened
    await expect(inboxLink).not.toContainText('1');
  });

  test('marks all notifications as read, clears sidebar badge, and shows empty state in Unread tab', async ({page}) => {
    await page.goto('/acme/inbox');

    const nav = page.getByRole('navigation').filter({has: page.getByRole('link', {name: tShell.nav.home})});
    const inboxLink = nav.getByRole('link', {name: new RegExp(`^${tShell.nav.inbox}`)});
    await expect(inboxLink).toContainText('2');

    const markAllButton = page.getByRole('button', {name: t.markAllRead});
    await expect(markAllButton).toBeEnabled();
    await markAllButton.click();

    await expect(markAllButton).toBeDisabled();
    await expect(inboxLink).not.toContainText('2');

    await page.getByRole('tab', {name: t.tabs.unread}).click();
    await expect(page.getByRole('heading', {name: t.empty.unreadTitle})).toBeVisible();
  });
});
