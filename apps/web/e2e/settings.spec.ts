import {CreateApiTokenResponse} from '@oxygen-pm/shared';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Settings;

test.describe('settings', () => {
  test.beforeEach(({page}) => signIn(page));

  test('profile: rename shows in the avatar menu; a reload restores the seed name', async ({page}) => {
    const p = t.profile;
    await page.goto('/acme/settings');
    await expect(page).toHaveURL('/acme/settings/profile');
    const main = page.getByRole('main');
    const name = main.getByRole('textbox', {name: p.name});
    await expect(name).toHaveValue('Ada Lovelace');
    await expect(main.getByRole('textbox', {name: p.email})).toHaveValue('ada@oxygen.dev');
    await expect(main.getByRole('textbox', {name: p.email})).not.toBeEditable();

    await name.fill('  ');
    await expect(main.getByText(p.nameError)).toBeVisible();
    await expect(main.getByRole('button', {name: p.save})).toBeDisabled();
    await name.fill('Ada King');
    await main.getByRole('button', {name: p.save}).click();
    await expect(page.getByRole('region', {name: 'Notifications'}).getByText(p.saved)).toBeVisible();

    await page.getByRole('button', {name: en.Shell.accountMenu}).click();
    await expect(page.getByRole('menuitem', {name: /Ada King/})).toBeVisible();
    await page.keyboard.press('Escape');

    // The mock data lives in the page: a reload brings back the seed.
    await page.reload();
    await expect(main.getByRole('textbox', {name: p.name})).toHaveValue('Ada Lovelace');
  });

  test('API tokens: create shows the secret once, the list shows its prefix, revoke removes it', async ({page}) => {
    await page.goto('/acme/settings/tokens');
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

  test('LLM key: save an Anthropic key, see it masked, replace with OpenAI-compatible, remove it', async ({page}) => {
    const l = t.llm;
    await page.goto('/acme/settings/tokens');
    const main = page.getByRole('main');
    // A client-side visit keeps the in-memory mock data for the whole test.
    await main.getByRole('link', {name: t.nav.llm}).click();
    await expect(page).toHaveURL('/acme/settings/llm');
    await expect(main.getByRole('heading', {level: 2, name: l.title})).toBeVisible();

    await main.getByRole('button', {name: l.save}).click();
    await expect(main.getByText(l.apiKeyError)).toBeVisible();
    await main.getByLabel(l.apiKey).fill('sk-ant-demo-secret-wxyz');
    await main.getByRole('button', {name: l.save}).click();
    await expect(main.getByText('••••wxyz')).toBeVisible();
    await expect(main.getByText(l.providers.anthropic.label)).toBeVisible();
    await expect(main.getByText('sk-ant-demo-secret-wxyz')).toHaveCount(0);

    await main.getByRole('button', {name: l.replace}).click();
    await main.getByRole('radio', {name: l.providers['openai-compatible'].label}).check();
    await main.getByLabel(l.apiKey).fill('sk-openai-1234');
    await main.getByRole('button', {name: l.save}).click();
    await expect(main.getByText(l.baseUrlError)).toBeVisible();
    await main.getByLabel(l.baseUrl).fill('https://llm.example.com/v1');
    await main.getByRole('button', {name: l.save}).click();
    await expect(main.getByText('••••1234')).toBeVisible();
    await expect(main.getByText('https://llm.example.com/v1')).toBeVisible();

    await main.getByRole('button', {name: l.remove}).click();
    await page.getByRole('alertdialog', {name: l.removeTitle}).getByRole('button', {name: l.remove}).click();
    await expect(main.getByLabel(l.apiKey)).toBeVisible();
    await expect(main.getByText('••••1234')).toHaveCount(0);
  });

  test('MCP guide: server URL, Claude Code and Claude Desktop config with a token placeholder, tools, link to tokens', async ({page}) => {
    const m = t.mcp;
    await page.goto('/acme/settings/mcp');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {level: 2, name: m.title})).toBeVisible();
    const url = 'http://localhost:3100/mcp';
    await expect(main.getByText(url, {exact: true})).toBeVisible();
    await expect(main.getByText(`claude mcp add --transport http oxygen ${url}`)).toBeVisible();
    await expect(main.getByText(`"AUTH_HEADER": "Bearer ${m.tokenPlaceholder}"`)).toBeVisible();
    await expect(main.getByRole('button', {name: /copy/i}).first()).toBeVisible();
    for (const kind of ['read', 'write'] as const) {
      await expect(main.getByRole('list', {name: m.tools[kind]}).getByRole('listitem')).toHaveCount(4);
    }
    await expect(main.getByText('create_task')).toBeVisible();

    await main.getByRole('link', {name: 'Create an API token'}).click();
    await expect(page).toHaveURL('/acme/settings/tokens');
  });
});

test.describe('settings as a member', () => {
  test.beforeEach(({page}) => signIn(page, 'u_p2'));

  test('LLM key is read-only for a member: no form, a note on who may change it', async ({page}) => {
    await page.goto('/acme/settings/llm');
    const main = page.getByRole('main');
    await expect(main.getByText(t.llm.managersOnly)).toBeVisible();
    await expect(main.getByLabel(t.llm.apiKey)).toHaveCount(0);
    await expect(main.getByRole('button', {name: t.llm.save})).toHaveCount(0);
  });
});
