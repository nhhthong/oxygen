import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Login;
const apiCalls = (page: import('@playwright/test').Page) => {
  const calls: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/api/')) calls.push(`${req.method()} ${new URL(req.url()).pathname}`);
  });
  return calls;
};

test.describe('login', () => {
  test.describe('wrong password', () => {
    test.use({allowedConsoleError: /401.*\/api\/auth\/login\)$/});
    test('shows an error and stays on /login', async ({page}) => {
      await page.goto('/login');
      await page.getByLabel(t.emailLabel).fill('ada@oxygen.dev');
      await page.getByLabel(t.passwordLabel).fill('wrong');
      const [response] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/auth/login')),
        page.getByRole('button', {name: t.submit}).click(),
      ]);
      expect(response.status()).toBe(401);
      await expect(page.getByRole('main').getByText(t.invalidCredentials)).toBeVisible();
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test('validates empty fields without a request', async ({page}) => {
    const calls = apiCalls(page);
    await page.goto('/login');
    await page.getByRole('button', {name: t.submit}).click();
    await expect(page.getByRole('main').getByText(t.invalidEmail)).toBeVisible();
    await expect(page.getByRole('main').getByText(t.passwordRequired)).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('logs in and lands on the workspace home', async ({page}) => {
    await page.goto('/login');
    await page.getByLabel(t.emailLabel).fill('ada@oxygen.dev');
    await page.getByLabel(t.passwordLabel).fill('oxygen-demo');
    await page.getByRole('button', {name: t.submit}).click();
    await expect(page).toHaveURL(/\/acme\/home$/);
    await expect(page.getByRole('main').getByRole('heading', {name: en.Home.title})).toBeVisible();
  });

  test.describe('OAuth without server credentials', () => {
    test.use({allowedConsoleError: /404.*\/api\/auth\/sign-in\/social\)$/});
    test('says the provider is not set up and stays on /login', async ({page}) => {
      const calls = apiCalls(page);
      await page.goto('/login');
      for (const provider of ['GitHub', 'Google']) {
        await page.getByRole('button', {name: provider}).click();
        await expect(page.getByText(en.Auth.oauthUnavailable.replace('{provider}', provider)).first()).toBeVisible();
      }
      expect(calls).toEqual(['POST /api/auth/sign-in/social', 'POST /api/auth/sign-in/social']);
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test('explains an email that already has a password account', async ({page}) => {
    await page.goto('/login?error=account_not_linked');
    await expect(page.getByRole('main').getByText(en.Auth.oauthNotLinked)).toBeVisible();
  });

  test('routes a session that returns from a provider', async ({page}) => {
    await signIn(page);
    await page.goto('/login?oauth=1');
    await expect(page).toHaveURL(/\/acme\/home$/);
  });

  test('links to forgot password and sign up', async ({page}) => {
    await page.goto('/login');
    await expect(page.getByRole('link', {name: t.forgotPassword})).toHaveAttribute('href', '/forgot-password');
    await expect(page.getByRole('link', {name: t.signUp})).toHaveAttribute('href', '/signup');
  });

  test.describe('Vietnamese browser', () => {
    test.use({locale: 'vi-VN'});
    test('shows Vietnamese labels', async ({page}) => {
      await page.goto('/login');
      await expect(page.getByRole('heading', {name: vi.Login.title})).toBeVisible();
      await expect(page.getByRole('button', {name: vi.Login.submit})).toBeVisible();
    });
  });
});
