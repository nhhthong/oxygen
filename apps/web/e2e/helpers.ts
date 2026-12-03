import type {Page} from '@playwright/test';
import en from '../messages/en.json' with {type: 'json'};
import {MOCK_SESSION_KEY} from '../src/mocks/db';
import {expect} from './fixtures';

/**
 * Signs up a new user and continues to `/onboarding`, all by client-side navigation:
 * the mock API keeps its state in page memory, so a full reload would lose the session.
 */
export async function signUpToOnboarding(page: Page, messages: typeof en = en, email = 'grace@example.com') {
  const t = messages.Signup;
  await page.goto('/signup');
  await page.getByLabel(t.nameLabel).fill('Grace Hopper');
  await page.getByLabel(t.emailLabel).fill(email);
  await page.getByLabel(t.passwordLabel).fill('correct-horse');
  await page.getByRole('button', {name: t.submit}).click();
  await page.getByRole('button', {name: t.continue}).click();
  await expect(page.getByRole('heading', {name: messages.Onboarding.workspaceTitle})).toBeVisible();
}

/** Starts every page of this test signed in as the seeded user, as a mock login would leave it. */
export async function signIn(page: Page, userId = 'u_ada') {
  await page.addInitScript(([key, id]) => sessionStorage.setItem(key, id), [MOCK_SESSION_KEY, userId] as const);
}
