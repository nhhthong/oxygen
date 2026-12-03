import en from '../messages/en.json' with {type: 'json'};
import vi from '../messages/vi.json' with {type: 'json'};
import {GITHUB_URL} from '../src/lib/links';
import {expect, test} from './fixtures';

const t = en.Landing;

test.describe('landing sections', () => {
  test('shows features, screenshot, self-host and footer, without pricing', async ({page}) => {
    await page.goto('/');
    for (const key of ['kanban', 'tasks', 'mcp', 'chat'] as const) {
      await expect(page.getByRole('heading', {name: t.features[key].title, exact: true})).toBeVisible();
    }
    const screenshot = page.getByRole('img', {name: t.hero.screenshotAlt});
    await expect(screenshot).toBeVisible();
    expect(await screenshot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('heading', {name: t.selfHost.title})).toBeVisible();
    await expect(page.getByText('docker compose up -d')).toBeVisible();
    await expect(page.getByText(t.footer.license)).toBeVisible();
    await expect(page.locator('footer').getByRole('link', {name: 'GitHub'})).toHaveAttribute('href', GITHUB_URL);
    await expect(page.getByText(/pricing/i)).toHaveCount(0);
    await expect(page.locator('a[href*="pricing" i]')).toHaveCount(0);
  });

  test('switches to Vietnamese and keeps it on the next page', async ({page, context}) => {
    await page.goto('/');
    await page.getByRole('radio', {name: 'Tiếng Việt'}).click();
    await expect(page.getByRole('heading', {level: 1})).toHaveText(vi.Landing.hero.title);
    expect((await context.cookies()).find((c) => c.name === 'NEXT_LOCALE')?.value).toBe('vi');
    await page.goto('/login');
    await expect(page.getByRole('heading', {name: vi.Login.title})).toBeVisible();
  });

  for (const width of [375, 1280]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`renders at ${width}px in ${colorScheme} mode`, async ({page}, testInfo) => {
        await page.setViewportSize({width, height: 900});
        await page.emulateMedia({colorScheme});
        await page.goto('/');
        await expect(page.getByRole('heading', {name: t.selfHost.title})).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(0);
        await page.screenshot({path: testInfo.outputPath(`landing-${width}-${colorScheme}.png`), fullPage: true});
      });
    }
  }
});
