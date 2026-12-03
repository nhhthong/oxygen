import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';

const t = en.ForgotPassword;
const isResetRequest = (url: string) => url.endsWith('/api/auth/forgot-password');

test.describe('forgot password', () => {
  // `/login` arrives with T-4 (#7); until then Next's prefetch of the back link returns 404. Remove in T-4.
  test.use({allowedConsoleErrors: [/404.*\/login\?_rsc=/]});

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
    });
  });
});
