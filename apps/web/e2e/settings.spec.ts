import {CreateApiTokenResponse} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Settings;

test.describe('settings', () => {
  test.beforeEach(({page}) => signIn(page));

  test('API tokens: create shows the secret once, the list shows its prefix, revoke removes it', async ({page}) => {
    await page.goto('/acme/settings');
    await expect(page).toHaveURL('/acme/settings/tokens');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 2, name: t.tokens.title})).toBeVisible();
    await expect(main.getByRole('link', {name: t.nav.tokens})).toHaveAttribute('aria-current', 'true');
    await expect(main.getByText(t.tokens.empty.title)).toBeVisible();

    await main.getByRole('button', {name: t.tokens.create}).click();
    const dialog = page.getByRole('dialog', {name: t.tokens.dialogTitle});
    await dialog.getByRole('button', {name: t.tokens.create}).click();
    // The dialog repeats the error in its live region.
    await expect(dialog.getByText(t.tokens.nameError).first()).toBeVisible();
    await dialog.getByRole('textbox', {name: t.tokens.name}).fill('CI bot');
    const created = page.waitForResponse((res) => res.url().endsWith('/api/tokens') && res.request().method() === 'POST');
    await dialog.getByRole('button', {name: t.tokens.create}).click();
    const {secret, token} = CreateApiTokenResponse.parse(await (await created).json());

    const shown = page.getByRole('dialog', {name: t.tokens.created.title});
    await expect(shown.getByText(t.tokens.created.warning)).toBeVisible();
    await expect(shown.getByText(secret)).toBeVisible();
    await shown.getByRole('button', {name: t.tokens.done}).click();
    await expect(shown).toBeHidden();

    const row = main.getByRole('row').filter({hasText: 'CI bot'});
    await expect(row).toContainText(`${token.prefix}…`);
    await expect(row).toContainText(t.tokens.never);
    await expect(main.getByText(secret)).toHaveCount(0);

    await row.getByRole('button', {name: t.tokens.revoke}).click();
    const confirm = page.getByRole('alertdialog', {name: t.tokens.revokeTitle.replace('{name}', 'CI bot')});
    await confirm.getByRole('button', {name: t.tokens.revoke}).click();
    await expect(row).toBeHidden();
    await expect(main.getByText(t.tokens.empty.title)).toBeVisible();
  });
});
