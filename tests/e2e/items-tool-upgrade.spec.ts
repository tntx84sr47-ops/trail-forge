import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS IQ2 stage 2 at 956x440, real CDP taps: bag → axe card shows "Upgrade to level 3" with its cost (iron rods, straps,
 * resin, planks, stone) → tap → the axe is level 3, the parts are gone (split rows taken in full), and the card now
 * quotes level 4 with the missing parts in red. Without a workbench in reach the button is disabled with the reason.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt: (x: number, z: number) => number }; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);

async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
}

test('IQ2 stage 2: upgrade the axe from the bag card (workbench, processed parts)', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    st.toolLevels.axe = 2;
    st.inventory.push({ id: 'axe', qty: 1, g: 2, dur: 100, uid: 'up1' });
    st.inventory.push({ id: 'plank', qty: 6 }, { id: 'stone', qty: 10 }, { id: 'iron_rod', qty: 1 }, { id: 'strap', qty: 2 }, { id: 'resin', qty: 1 }, { id: 'iron_rod', qty: 1 });
  });
  // no workbench in reach: the button is disabled and says why
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'up1');
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  await expect(page.locator('[data-items-upgrade="axe"]')).toBeDisabled();
  await expect(page.locator('[data-items-upbox] small')).toContainText('workbench');
  await page.evaluate(() => document.querySelector('[data-items-upbox]')?.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-iq2-upgrade-before-956x440.png' });
  // a workbench next to the hero: the button opens
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const p = t.state.player.position;
    t.state.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 1.2, y: t.game.heightAt(p.x + 1.2, p.z), z: p.z, rot: 0 });
    t.command({ type: 'openPanel', panel: null });
  });
  await tapSel(page, cdp, '[data-act="bag"]');
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  await expect(page.locator('[data-items-upgrade="axe"]')).toBeEnabled({ timeout: 10_000 });
  await expect(page.locator('[data-items-upgrade="axe"]')).toContainText('3');
  await tapSel(page, cdp, '[data-items-upgrade="axe"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.toolLevels.axe === 3, null, { timeout: 10_000 });
  const st = await S(page);
  const n = (id: string) => st.inventory.filter((r: { id: string; g?: number }) => r.id === id && r.g === undefined).reduce((a: number, r: { qty: number }) => a + r.qty, 0);
  expect(n('iron_rod')).toBe(0);
  expect(n('plank')).toBe(0);
  // the card now quotes level 4, parts missing in red
  const idx2 = st.inventory.findIndex((r: { uid?: string }) => r.uid === 'up1');
  if (!(await page.locator('[data-items-upgrade="axe"]').count())) await tapSel(page, cdp, `[data-inv="${idx2}"]`);
  await expect(page.locator('[data-items-upgrade="axe"]')).toContainText('4');
  await expect(page.locator('[data-items-upbox] .ix-cost.miss').first()).toBeVisible();
  await page.waitForTimeout(3500); // the "upgraded" toast fades off the cost row
  await page.evaluate(() => document.querySelector('[data-items-upbox]')?.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-iq2-upgrade-after-956x440.png' });
  await browser.close();
});
