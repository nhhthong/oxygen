import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signUpToOnboarding} from './helpers';

const t = en.Onboarding;

test.describe('onboarding step 1', () => {
  test.describe('taken slug', () => {
    test.use({allowedConsoleError: /409.*\/api\/workspaces\)$/});
    test('shows "slug taken" inline', async ({page}) => {
      await signUpToOnboarding(page);
      await page.getByLabel(t.nameLabel).fill('Acme');
      const [response] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/workspaces') && res.request().method() === 'POST'),
        page.getByRole('button', {name: t.create}).click(),
      ]);
      expect(response.status()).toBe(409);
      await expect(page.getByRole('main').getByText(t.slugTaken)).toBeVisible();
    });
  });

  test('rejects a reserved slug without a request', async ({page}) => {
    await signUpToOnboarding(page);
    const calls: string[] = [];
    page.on('request', (req) => {
      if (req.url().endsWith('/api/workspaces')) calls.push(req.url());
    });
    await page.getByLabel(t.nameLabel).fill('Login');
    await expect(page.getByLabel(t.slugLabel)).toHaveValue('login');
    await page.getByRole('button', {name: t.create}).click();
    await expect(page.getByRole('main').getByText(t.slugInvalid)).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('creates the workspace, skips invites, and lands on its home', async ({page}) => {
    await signUpToOnboarding(page);
    await page.getByLabel(t.nameLabel).fill('Moon Labs');
    await expect(page.getByLabel(t.slugLabel)).toHaveValue('moon-labs');
    const [response] = await Promise.all([
      page.waitForResponse((res) => res.url().endsWith('/api/workspaces') && res.request().method() === 'POST'),
      page.getByRole('button', {name: t.create}).click(),
    ]);
    expect(response.status()).toBe(201);
    await expect(page.getByRole('heading', {name: t.inviteTitle.replace('{workspace}', 'Moon Labs')})).toBeVisible();
    await page.getByRole('button', {name: t.skip}).click();
    await expect(page).toHaveURL(/\/moon-labs\/home$/);
    await expect(page.getByRole('main').getByRole('heading', {name: en.Home.title})).toBeVisible();
      await expect(page.getByRole('navigation').getByText('Moon Labs').first()).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', {name: 'Getting started'})).toBeVisible();
  });

  test.describe('without a session', () => {
    test.use({allowedConsoleError: /401.*\/api\/auth\/session\)$/});
    test('asks the visitor to sign in', async ({page}) => {
      await page.goto('/onboarding');
      await expect(page.getByRole('heading', {name: t.signInTitle})).toBeVisible();
      await expect(page.getByRole('link', {name: t.signIn})).toHaveAttribute('href', '/login');
    });
  });
});
