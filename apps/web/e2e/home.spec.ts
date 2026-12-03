import {WorkspaceHome} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';

const t = en.WorkspaceHome;

test.describe('workspace home placeholder', () => {
  // The browser logs every 404 response; the not-found case expects exactly this one.
  test.use({allowedConsoleErrors: [/404.*\/api\/workspaces\/nope\)$/]});

  test('shows the workspace and its sample project', async ({page}) => {
    const responsePromise = page.waitForResponse((res) => res.url().endsWith('/api/workspaces/acme'));
    await page.goto('/acme/home');
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    expect(WorkspaceHome.safeParse(await response.json()).success).toBe(true);
    await expect(page.getByRole('heading', {name: 'Acme'})).toBeVisible();
    await expect(page.getByText('Getting started')).toBeVisible();
  });

  test('shows a not-found state for an unknown workspace', async ({page}) => {
    await page.goto('/nope/home');
    await expect(page.getByRole('heading', {name: t.notFoundTitle})).toBeVisible();
    await expect(page.getByRole('link', {name: t.backHome})).toHaveAttribute('href', '/');
  });
});
