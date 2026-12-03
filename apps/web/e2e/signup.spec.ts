import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';

const t = en.Signup;

async function fill(page: import('@playwright/test').Page, email: string) {
  await page.getByLabel(t.nameLabel).fill('Grace Hopper');
  await page.getByLabel(t.emailLabel).fill(email);
  await page.getByLabel(t.passwordLabel).fill('correct-horse');
}

test.describe('sign up', () => {
  test.describe('existing email', () => {
    test.use({allowedConsoleError: /409.*\/api\/auth\/signup\)$/});
    test('shows "account already exists"', async ({page}) => {
      await page.goto('/signup');
      await fill(page, 'ada@oxygen.dev');
      const [response] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/auth/signup')),
        page.getByRole('button', {name: t.submit}).click(),
      ]);
      expect(response.status()).toBe(409);
      await expect(page.getByRole('main').getByText(t.emailTaken)).toBeVisible();
    });
  });

  test('validates fields without a request', async ({page}) => {
    const calls: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/')) calls.push(req.url());
    });
    await page.goto('/signup');
    await page.getByLabel(t.emailLabel).fill('grace@');
    await page.getByLabel(t.passwordLabel).fill('short');
    await page.getByRole('button', {name: t.submit}).click();
    await expect(page.getByRole('main').getByText(t.nameRequired)).toBeVisible();
    await expect(page.getByRole('main').getByText(t.invalidEmail)).toBeVisible();
    await expect(page.getByRole('main').getByText(t.passwordTooShort)).toBeVisible();
    expect(calls).toEqual([]);
  });

  test.describe('new account', () => {
    // `/onboarding` arrives with T-6 (#9); until then the Continue navigation lands on a 404. Remove in T-6.
    test.use({allowedConsoleError: /404.*\/onboarding/});
    test('shows the verify-email screen, resends, and continues to onboarding', async ({page}) => {
      await page.goto('/signup');
      await fill(page, 'grace@example.com');
      const [response] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/auth/signup')),
        page.getByRole('button', {name: t.submit}).click(),
      ]);
      expect(response.status()).toBe(201);
      await expect(page.getByRole('heading', {name: t.verifyTitle})).toBeVisible();
      await expect(page.getByRole('main').getByText(/grace@example\.com/)).toBeVisible();

      const [resend] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/auth/resend-verification')),
        page.getByRole('button', {name: t.resend}).click(),
      ]);
      expect(resend.status()).toBe(202);
      await expect(page.getByText(t.resent.replace('{email}', 'grace@example.com')).first()).toBeVisible();

      await page.getByRole('button', {name: t.continue}).click();
      await expect(page).toHaveURL(/\/onboarding$/);
    });
  });

  test('links to log in', async ({page}) => {
    await page.goto('/signup');
    await expect(page.getByRole('link', {name: t.logIn})).toHaveAttribute('href', '/login');
  });

  test.describe('Vietnamese browser', () => {
    test.use({locale: 'vi-VN'});
    test('shows Vietnamese labels', async ({page}) => {
      await page.goto('/signup');
      await expect(page.getByRole('heading', {name: vi.Signup.title})).toBeVisible();
    });
  });
});
