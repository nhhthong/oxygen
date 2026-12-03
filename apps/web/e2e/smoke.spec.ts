import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {GITHUB_URL} from '../src/lib/links';
import {expect, test} from './fixtures';

test.describe('landing', () => {
  test('renders the hero in English', async ({page}) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', {level: 1})).toHaveText(
      'Open-source project management, built for humans and AI agents',
    );
    await expect(page.getByRole('link', {name: en.Landing.hero.github})).toHaveAttribute('href', GITHUB_URL);
  });

  test.describe('Vietnamese browser', () => {
    test.use({locale: 'vi-VN'});
    test('renders the hero in Vietnamese', async ({page}) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
      await expect(page.getByRole('heading', {level: 1})).toHaveText(vi.Landing.hero.title);
    });
  });

  test('follows the system color scheme', async ({page}) => {
    // Astryx sets `color-scheme: light dark`; the canvas and text colors follow the system.
    const headingColor = async () => {
      await page.goto('/');
      return page.getByRole('heading', {level: 1}).evaluate((el) => getComputedStyle(el).color);
    };
    await page.emulateMedia({colorScheme: 'light'});
    expect(await headingColor()).toBe('rgb(0, 0, 0)');
    await page.emulateMedia({colorScheme: 'dark'});
    expect(await headingColor()).toBe('rgb(255, 255, 255)');
  });
});
