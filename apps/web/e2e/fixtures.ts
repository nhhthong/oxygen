import {test as base, expect} from '@playwright/test';

type Fixtures = {
  /**
   * Console errors a spec expects, matched against "<text> (<url>)". Unset unless a comment says why.
   * One pattern (join cases with `|`): Playwright reads a two-item array option as [value, fixtureOptions].
   */
  allowedConsoleError: RegExp | undefined;
  consoleErrors: string[];
};

/** Fails any test whose page logs a console error or throws. */
export const test = base.extend<Fixtures>({
  allowedConsoleError: [undefined, {option: true}],
  consoleErrors: [
    async ({page, allowedConsoleError}, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${msg.text()} (${msg.location().url})`);
      });
      page.on('pageerror', (err) => errors.push(err.message));
      await use(errors);
      const unexpected = errors.filter((e) => !allowedConsoleError?.test(e));
      expect(unexpected, 'console errors').toEqual([]);
    },
    {auto: true},
  ],
});

export {expect};
