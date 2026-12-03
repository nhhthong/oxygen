import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {expect, test} from './fixtures';

/** The whole visitor journey, by client-side navigation only (mock API state lives in page memory). */
for (const [locale, m, sent] of [
  ['en-US', en, '2 invitations sent'],
  ['vi-VN', vi, 'Đã gửi 2 lời mời'],
] as const) {
  test.describe(`visitor journey (${locale})`, () => {
    test.use({locale});

    test('landing → sign up → onboarding → invites → workspace home', async ({page}) => {
      await page.goto('/');
      await page.getByRole('link', {name: m.Landing.hero.getStarted}).click();
      await expect(page).toHaveURL(/\/signup$/);

      await page.getByLabel(m.Signup.nameLabel).fill('Grace Hopper');
      await page.getByLabel(m.Signup.emailLabel).fill('grace@example.com');
      await page.getByLabel(m.Signup.passwordLabel).fill('correct-horse');
      await page.getByRole('button', {name: m.Signup.submit}).click();
      await page.getByRole('button', {name: m.Signup.continue}).click();

      await page.getByLabel(m.Onboarding.nameLabel).fill('Moon Labs');
      await page.getByRole('button', {name: m.Onboarding.create}).click();

      const invites = page.getByLabel(m.Onboarding.invitesLabel);
      await invites.fill('bo@');
      await page.getByRole('button', {name: m.Onboarding.sendInvites}).click();
      await expect(page.getByRole('main').getByText(m.Onboarding.inviteInvalid.replace('{email}', 'bo@'))).toBeVisible();

      await invites.fill('bo@example.com, cy@example.com');
      const [request] = await Promise.all([
        page.waitForRequest((req) => req.url().endsWith('/api/workspaces/moon-labs/invites')),
        page.getByRole('button', {name: m.Onboarding.sendInvites}).click(),
      ]);
      expect(request.postDataJSON()).toEqual({emails: ['bo@example.com', 'cy@example.com']});
      expect((await request.response())?.status()).toBe(201);

      await expect(page.getByText(sent).first()).toBeVisible();
      await expect(page).toHaveURL(/\/moon-labs\/home$/);
      await expect(page.getByRole('main').getByRole('heading', {name: m.Home.title})).toBeVisible();
      await expect(page.getByRole('navigation').getByText('Moon Labs').first()).toBeVisible();
      await expect(page.getByRole('navigation').getByRole('link', {name: 'Getting started'})).toBeVisible();
    });
  });
}
