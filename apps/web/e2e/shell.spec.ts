import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Shell;

test.describe('app shell', () => {
  test.describe('signed in', () => {
    test.beforeEach(({page}) => signIn(page));

    test('quick create makes a task in OXY that opens at its URL and shows in the task list', async ({page}) => {
      await page.goto('/acme/home');
      await page.getByRole('button', {name: t.quickCreate.button}).click();
      const dialog = page.getByRole('dialog', {name: t.quickCreate.title});
      await dialog.getByRole('combobox', {name: t.quickCreate.project}).click();
      await page.getByRole('option', {name: 'Oxygen Web'}).click();
      await dialog.getByRole('textbox', {name: t.quickCreate.taskTitle}).fill('Write the release notes');
      await dialog.getByRole('button', {name: t.quickCreate.create}).click();

      await expect(page).toHaveURL(/\/acme\/tasks\/OXY-\d+$/);
      const key = new URL(page.url()).pathname.split('/').pop()!;
      await expect(page.getByRole('heading', {name: 'Write the release notes'})).toBeVisible();

      // A client-side visit: a full page load would reset the in-memory mock data.
      await page.keyboard.press('Escape');
      await page.getByRole('navigation').getByRole('link', {name: t.nav.tasks}).click();
      await expect(page).toHaveURL('/acme/tasks');
      const row = page.getByRole('main').getByRole('row').filter({hasText: 'Write the release notes'});
      await expect(row).toContainText(key);
      await expect(row).toContainText('Todo');
    });

    test('side nav routes to each section and the pinned project', async ({page}) => {
      await page.goto('/acme/home');
      const nav = page.getByRole('navigation').filter({has: page.getByRole('link', {name: t.nav.home})});
      await expect(nav.getByText('Acme').first()).toBeVisible();
      for (const id of ['dashboard', 'projects', 'tasks'] as const) {
        await nav.getByRole('link', {name: t.nav[id], exact: true}).click();
        await expect(page).toHaveURL(`/acme/${id}`);
        await expect(page.getByRole('main').getByRole('heading', {name: en.Placeholder[id]})).toBeVisible();
      }
      await nav.getByRole('link', {name: t.nav.settings, exact: true}).click();
      await expect(page).toHaveURL('/acme/settings/profile');
      await expect(page.getByRole('main').getByRole('heading', {name: en.Settings.title})).toBeVisible();
      await nav.getByRole('link', {name: 'Getting started'}).click();
      await expect(page).toHaveURL('/acme/projects/GS');
      await nav.getByRole('link', {name: t.nav.home}).click();
      await expect(page).toHaveURL('/acme/home');
    });

    test('⌘K opens the palette and Enter navigates', async ({page}) => {
      await page.goto('/acme/home');
      await expect(page.getByRole('button', {name: t.search})).toBeVisible();
      await page.keyboard.press('ControlOrMeta+k');
      const palette = page.getByRole('dialog', {name: t.paletteLabel});
      await expect(palette).toBeVisible();
      await page.keyboard.type(t.nav.tasks);
      await expect(palette.getByRole('option')).toHaveText([t.nav.tasks]);
      // Astryx clears the highlight on each query: ArrowDown picks the first match.
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/acme/tasks');
      await expect(palette).toBeHidden();
    });

    test('the session survives a reload', async ({page}) => {
      await page.goto('/acme/dashboard');
      await page.reload();
      await expect(page.getByRole('main').getByRole('heading', {name: en.Placeholder.dashboard})).toBeVisible();
    });
  });

  test.describe('without a session', () => {
    // The browser logs the session check's 401 response.
    test.use({allowedConsoleError: /401.*\/api\/auth\/session\)$/});

    test('redirects to /login', async ({page}) => {
      await page.goto('/acme/home');
      await expect(page).toHaveURL('/login');
    });

    test('log out from the avatar menu returns to /login and stays signed out', async ({page}) => {
      await page.goto('/login');
      await page.getByLabel(en.Login.emailLabel).fill('ada@oxygen.dev');
      await page.getByLabel(en.Login.passwordLabel).fill('oxygen-demo');
      await page.getByRole('button', {name: en.Login.submit}).click();
      await expect(page).toHaveURL('/acme/home');
      await page.getByRole('button', {name: t.accountMenu}).click();
      await page.getByRole('menuitem', {name: t.logOut}).click();
      await expect(page).toHaveURL('/login');
      await page.goto('/acme/home');
      await expect(page).toHaveURL('/login');
    });
  });
});
