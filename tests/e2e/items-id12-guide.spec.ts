import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D1/I-D2 at 956x440 (SwiftShader: layout only, no phone claim): the kiln worth line switches hub with a real tap;
 * in the Meadow bakery without flour a tap on 'Lakeside ➜' in the chain hint closes the sheet and shows the guide chip
 * (Mill · Lakeside — direction, distance); arriving in Lakeside clears it. RU shot of the chip.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}
const goTo = (page: Page, id: string, items: Array<[string, number]>) =>
  page.evaluate(
    ([vid, its]) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const s = tf.state;
      const v = s.villages.find((x: { id: string }) => x.id === vid) ?? s.villages[0];
      s.player.position.x = v.center.x;
      s.player.position.z = v.center.z;
      s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
      s.coins = 300;
      for (const [iid, n] of its as Array<[string, number]>) {
        const r = s.inventory.find((x: { id: string; uid?: string }) => x.id === iid && !x.uid);
        if (r) r.qty = n;
        else if (n) s.inventory.push({ id: iid, qty: n });
      }
    },
    [id, items] as const,
  );

test('I-D1/I-D2: worth hub selector, chain-hint guide chip (956x440, EN + RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const s = (window as unknown as { __tf: TF }).__tf.state;
    if (s.story) s.story.card = null;
  });
  // I-D1: hub selector on the kiln worth line
  await goTo(page, 'forest', [['wood', 40]]);
  await tapSel(page, cdp, '#tf-shop-chip');
  if (await page.locator('[data-ws="tab"][data-id^="kiln:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="kiln:"]');
  const first = await page.locator('[data-ws="hub"].on').getAttribute('data-id');
  const other = await page.locator('[data-ws="hub"]:not(.on)').first().getAttribute('data-id');
  expect(other).toBeTruthy();
  await tapSel(page, cdp, `[data-ws="hub"][data-id="${other}"]`);
  await expect(page.locator('[data-ws="hub"].on')).toHaveAttribute('data-id', other!);
  expect(other).not.toBe(first);
  await page.screenshot({ path: 'docs/shots/items-id1-hub-en-956x440.png' });
  await tapSel(page, cdp, '[data-ws="x"]');
  // I-D2: hint → guide chip
  await goTo(page, 'meadow', [['flour', 0]]);
  await page.waitForTimeout(500);
  await tapSel(page, cdp, '#tf-shop-chip');
  if (await page.locator('[data-ws="tab"][data-id^="bakery:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="bakery:"]');
  await tapSel(page, cdp, '[data-ws="guide"][data-v="lakeside"]');
  await expect(page.locator('#tf-workshop')).toBeHidden();
  await expect(page.locator('#tf-guide-chip')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#tf-guide-chip')).toContainText('Mill');
  await expect(page.locator('#tf-guide-chip')).toContainText(' m');
  await page.screenshot({ path: 'docs/shots/items-id2-guide-en-956x440.png' });
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('#tf-guide-chip')).toContainText('Мельница', { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/items-id2-guide-ru-956x440.png' });
  // arrive: the chip clears
  await goTo(page, 'lakeside', []);
  await expect(page.locator('#tf-guide-chip')).toBeHidden({ timeout: 10_000 });
  expect(errs).toEqual([]);
  await browser.close();
});
