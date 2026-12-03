import {test as base, expect} from '@playwright/test';

type Fixtures = {
  /** Console errors a spec expects, matched against "<text> (<url>)". Keep empty unless a comment says why. */
  allowedConsoleErrors: RegExp[];
  consoleErrors: string[];
};

/** Fails any test whose page logs a console error or throws. */
export const test = base.extend<Fixtures>({
  allowedConsoleErrors: [[], {option: true}],
  consoleErrors: [
    async ({page, allowedConsoleErrors}, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${msg.text()} (${msg.location().url})`);
      });
      page.on('pageerror', (err) => errors.push(err.message));
      await use(errors);
      const unexpected = errors.filter((e) => !allowedConsoleErrors.some((re) => re.test(e)));
      expect(unexpected, 'console errors').toEqual([]);
    },
    {auto: true},
  ],
});

export {expect};
