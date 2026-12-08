/* LEAD S-235ca06: the age asked at registration decides every child rule in a solo world. Before, a solo world always started
   with parental.profile 'child', so Dad played under child rules (and a child-only gate would stop him). Emulated, 956x440. */
import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

for (const who of [{ kind: 'adult', preset: 'dad', want: 'adult' }, { kind: 'child', preset: 'jacqueline', want: 'child' }] as const) {
  test(`a ${who.kind} device profile starts a solo world as parental '${who.want}' @956x440`, async () => {
    test.setTimeout(150_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    try {
      const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
      await context.addInitScript(() => { try { localStorage.setItem('tf.locale', 'en'); } catch { /* ignore */ } });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const press = async (sel: string) => {
        await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
        await tap(cdp, await centerOf(page, sel), 80);
        await page.waitForTimeout(300);
      };
      await page.goto(APP + '?title=1&gpu=1&jac=0&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
      await press('#st-new'); // a new phone: who is playing → preset → age → creator → world dialog
      await press(`[data-preset="${who.preset}"]`);
      await press('#age-ok');
      await press('#cr-save');
      await press('#wd-offline'); // a solo world on this phone
      await page.waitForFunction(() => !!(window as any).__tf?.state, null, { timeout: 120_000 });
      await expect.poll(() => page.evaluate(() => (window as any).__tf.state.parental.profile), { timeout: 30_000 }).toBe(who.want);
    } finally {
      await browser.close();
    }
  });
}
