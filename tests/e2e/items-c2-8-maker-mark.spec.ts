import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** ITEMS C2-8 at 956x440 (SwiftShader: layout only): an axe made by the active member shows «Made by You · <title> · Smith» on the item card. */
type G = { state: any; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('C2-8: maker mark on the item card (956x440)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: G }).__tf;
    const st = tf.state;
    st.skills[st.activeId] = { ...(st.skills[st.activeId] ?? {}), xp: { smith: 100 } };
    st.inventory.push({ id: 'axe', qty: 1, g: 2, dur: 100, uid: 'mm1', by: st.activeId });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  const cell = page.locator('[data-inv]').filter({ has: page.locator('text=Axe') }).first();
  await cell.click({ timeout: 15_000 });
  const mark = page.locator('[data-items-card] [data-maker]');
  await expect(mark).toHaveText(/Made by: You · Expert · Smith/, { timeout: 15_000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-c2-8-maker-mark-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
