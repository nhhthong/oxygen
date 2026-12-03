import type {Page} from '@playwright/test';
import en from '../messages/en.json' with {type: 'json'};
import {expect, test} from './fixtures';
import {signIn} from './helpers';

const t = en.Chat;

const conversation = (page: Page) => page.getByRole('region', {name: t.conversationLabel});

async function send(page: Page, text: string) {
  const box = page.getByRole('main').getByRole('textbox');
  await box.fill(text);
  await box.press('Enter');
}

test.describe('home chat', () => {
  test.beforeEach(({page}) => signIn(page));

  test('first message opens the conversation with a mocked reply and a history entry', async ({page}) => {
    await page.goto('/acme/home');
    await send(page, 'What are my tasks?');
    await expect(page).toHaveURL(/\/acme\/home\?c=conv_\d+$/);
    const chat = conversation(page);
    await expect(chat.getByText('What are my tasks?', {exact: true})).toBeVisible();
    await expect(chat.getByText(/^You have \d+ open tasks\./)).toBeVisible();
    await expect(chat.getByText(t.preview)).toBeVisible();
    const history = page.getByRole('navigation', {name: t.history});
    await expect(history.getByRole('listitem')).toHaveText(['What are my tasks?']);
  });

  test('history keeps conversations newest first and restores a selected one', async ({page}) => {
    await page.goto('/acme/home');
    await send(page, 'List projects');
    await expect(conversation(page).getByText(/^This workspace has 4 projects/)).toBeVisible();

    const history = page.getByRole('navigation', {name: t.history});
    await history.getByRole('link', {name: t.newChat}).click();
    await expect(page).toHaveURL('/acme/home');
    // A suggested prompt fills the box; sending it starts the second conversation.
    await page.getByRole('main').getByRole('heading', {name: en.Home.suggestions.blockers.heading}).click();
    await page.getByRole('main').getByRole('textbox').press('Enter');
    await expect(conversation(page).getByText(/open tasks in this workspace are overdue\.$/)).toBeVisible();
    await expect(history.getByRole('listitem')).toHaveText([en.Home.suggestions.blockers.prompt, 'List projects']);

    await history.getByRole('link', {name: 'List projects'}).click();
    await expect(conversation(page).getByText(/^This workspace has 4 projects/)).toBeVisible();
    await expect(conversation(page).getByText(/overdue/)).toHaveCount(0);
  });

  test('a follow-up message stays in the same conversation', async ({page}) => {
    await page.goto('/acme/home');
    await send(page, 'Hello');
    await expect(page).toHaveURL(/\?c=/);
    const url = page.url();
    await send(page, 'List projects');
    await expect(conversation(page).getByText(/^This workspace has 4 projects/)).toBeVisible();
    expect(page.url()).toBe(url);
    await expect(page.getByRole('navigation', {name: t.history}).getByRole('listitem')).toHaveCount(1);
  });
});
