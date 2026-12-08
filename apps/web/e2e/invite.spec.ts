import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Invite;

test.describe('workspace invite acceptance', () => {
  test.describe('invalid token', () => {
    test.use({allowedConsoleError: /404.*\/api\/invites\/nonexistent-token\)$/});
    test('renders not-found state on 404', async ({page}) => {
      await page.goto('/invite/nonexistent-token');
      await expect(page.getByRole('heading', {name: t.notFoundTitle})).toBeVisible();
      await expect(page.getByRole('main').getByText(t.notFoundBody)).toBeVisible();
      await expect(page.getByRole('link', {name: t.backToLogin})).toHaveAttribute('href', '/login');
    });
  });

  test.describe('expired token', () => {
    test.use({allowedConsoleError: /410.*\/api\/invites\/expired-invite-token\)$/});
    test('renders expired state on 410', async ({page}) => {
      await page.goto('/invite/expired-invite-token');
      await expect(page.getByRole('heading', {name: t.expiredTitle})).toBeVisible();
      await expect(page.getByRole('main').getByText(t.expiredBody)).toBeVisible();
      await expect(page.getByRole('link', {name: t.backToLogin})).toHaveAttribute('href', '/login');
    });
  });

  test.describe('unauthenticated visitor flow', () => {
    test.use({allowedConsoleError: /401.*\/api\/auth\/session\)$/});
    test('previews invite, preserves ?next= across login/signup, accepts, and lands in workspace', async ({page}) => {
      await page.goto('/invite/demo-invite-token');
      await expect(page.getByRole('heading', {name: t.title.replace('{workspace}', 'Acme')})).toBeVisible();
      await expect(page.getByRole('main').getByText('invited@oxygen.dev').first()).toBeVisible();

      await page.getByRole('link', {name: t.signIn}).click();
      await expect(page).toHaveURL(/\/login\?next=%2Finvite%2Fdemo-invite-token$/);

      await page.getByRole('link', {name: en.Login.signUp}).click();
      await expect(page).toHaveURL(/\/signup\?next=%2Finvite%2Fdemo-invite-token$/);

      await page.getByLabel(en.Signup.nameLabel).fill('Invited User');
      await page.getByLabel(en.Signup.emailLabel).fill('invited@oxygen.dev');
      await page.getByLabel(en.Signup.passwordLabel).fill('correct-horse');
      await page.getByRole('button', {name: en.Signup.submit}).click();
      await page.getByRole('button', {name: en.Signup.continue}).click();

      await expect(page).toHaveURL(/\/invite\/demo-invite-token$/);
      const [acceptRes] = await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/api/invites/demo-invite-token/accept')),
        page.getByRole('button', {name: t.accept}).click(),
      ]);
      expect(acceptRes.status()).toBe(200);

      await expect(page).toHaveURL(/\/acme\/home$/);
      await expect(page.getByRole('main').getByRole('heading', {name: en.Home.title})).toBeVisible();
    });
  });

  test('shows email-mismatch banner for wrong signed-in user and lets them switch account', async ({page}) => {
    await signIn(page, 'u_ada');
    await page.goto('/invite/demo-invite-token');
    await expect(page.getByRole('main').getByText(t.mismatchTitle)).toBeVisible();
    await expect(page.getByRole('main').getByText(/ada@oxygen\.dev/)).toBeVisible();
    await expect(page.getByRole('main').getByText(/invited@oxygen\.dev/).first()).toBeVisible();

    await page.getByRole('button', {name: t.switchAccount}).click();
    await expect(page).toHaveURL(/\/login\?next=%2Finvite%2Fdemo-invite-token$/);
  });

  test('ignores external open-redirect ?next= URLs on /login', async ({page}) => {
    for (const unsafe of ['https://evil.com', '//evil.com']) {
      await page.goto(`/login?next=${encodeURIComponent(unsafe)}`);
      await expect(page.getByRole('link', {name: en.Login.signUp})).toHaveAttribute('href', '/signup');
      await page.getByLabel(en.Login.emailLabel).fill('ada@oxygen.dev');
      await page.getByLabel(en.Login.passwordLabel).fill('oxygen-demo');
      await page.getByRole('button', {name: en.Login.submit}).click();
      await expect(page).toHaveURL(/\/acme\/home$/);
    }
  });

  test.describe('Vietnamese browser', () => {
    test.use({locale: 'vi-VN', allowedConsoleError: /401.*\/api\/auth\/session\)$/});
    test('shows Vietnamese invite labels', async ({page}) => {
      await page.goto('/invite/demo-invite-token');
      await expect(page.getByRole('heading', {name: vi.Invite.title.replace('{workspace}', 'Acme')})).toBeVisible();
      await expect(page.getByRole('link', {name: vi.Invite.signIn})).toBeVisible();
    });
  });
});
