import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';

const t = en.ForgotPassword;
const isResetRequest = (url: string) => url.endsWith('/api/auth/forgot-password');

test.describe('forgot password', () => {
  test('rejects an invalid email without sending a request', async ({page}) => {
    const requests: string[] = [];
    page.on('request', (req) => {
      if (isResetRequest(req.url())) requests.push(req.url());
    });
    await page.goto('/forgot-password');
    await page.getByLabel(t.emailLabel).fill('not-an-email');
    await page.getByRole('button', {name: t.submit}).click();
    await expect(page.getByRole('main').getByText(t.invalidEmail)).toBeVisible();
    expect(requests).toEqual([]);
  });

  test('sends the request to the mocked API and confirms', async ({page}) => {
    await page.goto('/forgot-password');
    await page.getByLabel(t.emailLabel).fill('ada@oxygen.dev');
    const [response] = await Promise.all([
      page.waitForResponse((res) => isResetRequest(res.url())),
      page.getByRole('button', {name: t.submit}).click(),
    ]);
    expect(response.status()).toBe(202);
    expect(response.fromServiceWorker()).toBe(true);
    await expect(page.getByRole('heading', {name: t.sentTitle})).toBeVisible();
    await expect(page.getByRole('main').getByText(/ada@oxygen.dev/)).toBeVisible();
    await expect(page.getByRole('link', {name: t.backToLogin})).toHaveAttribute('href', '/login');
  });

  test.describe('Vietnamese browser', () => {
    test.use({locale: 'vi-VN'});
    test('shows Vietnamese labels', async ({page}) => {
      await page.goto('/forgot-password');
      await expect(page.getByRole('heading', {name: vi.ForgotPassword.title})).toBeVisible();
      await page.goto('/reset-password?token=valid-reset-token');
      await expect(page.getByRole('heading', {name: vi.ResetPassword.title})).toBeVisible();
    });
  });
});

const rt = en.ResetPassword;
const isCompleteResetRequest = (url: string) => url.endsWith('/api/auth/reset-password');

test.describe('reset password', () => {
  test('shows an error banner when the token query parameter is missing', async ({page}) => {
    await page.goto('/reset-password');
    await expect(page.getByRole('main').getByText(rt.missingToken)).toBeVisible();
    await expect(page.getByRole('link', {name: rt.requestNewLink})).toHaveAttribute('href', '/forgot-password');
  });

  test.describe('invalid token', () => {
    test.use({allowedConsoleError: /400.*\/api\/auth\/reset-password\)$/});
    test('shows an error banner when the token is invalid', async ({page}) => {
      await page.goto('/reset-password?token=expired-or-invalid');
      await page.getByLabel(rt.passwordLabel).fill('new-password-123');
      const [response] = await Promise.all([
        page.waitForResponse((res) => isCompleteResetRequest(res.url())),
        page.getByRole('button', {name: rt.submit}).click(),
      ]);
      expect(response.status()).toBe(400);
      await expect(page.getByRole('main').getByText(rt.invalidToken)).toBeVisible();
    });
  });

  test('resets the password with a valid token and links back to login', async ({page}) => {
    await page.goto('/reset-password?token=valid-reset-token');
    await page.getByLabel(rt.passwordLabel).fill('new-password-123');
    const [response] = await Promise.all([
      page.waitForResponse((res) => isCompleteResetRequest(res.url())),
      page.getByRole('button', {name: rt.submit}).click(),
    ]);
    expect(response.status()).toBe(200);
    await expect(page.getByRole('heading', {name: rt.successTitle})).toBeVisible();
    await expect(page.getByRole('link', {name: rt.backToLogin})).toHaveAttribute('href', '/login');
  });
});
