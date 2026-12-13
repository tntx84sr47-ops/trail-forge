import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS IP4 at 956x440 (SwiftShader: layout only, no phone claim): forest kiln quote shows the 'At the exchange … coins' worth
 * line; meadow bakery without flour shows the chain hint 'Flour — Mill: …' and Start stays disabled. RU shot of the hint.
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

test('IP4: worth line on the kiln, chain hint on the bakery (956x440, EN + RU)', async () => {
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
  await goTo(page, 'forest', [['wood', 40]]);
  await tapSel(page, cdp, '#tf-shop-chip');
  if (await page.locator('[data-ws="tab"][data-id^="kiln:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="kiln:"]');
  await expect(page.locator('#tf-workshop h3')).toContainText('Charcoal kiln');
  await expect(page.locator('[data-ws-worth]')).toContainText('At the exchange');
  await expect(page.locator('[data-ws-worth]')).toContainText('coins');
  await expect(page.locator('[data-ws-hint]')).toHaveCount(0);
  await page.screenshot({ path: 'docs/shots/items-ip4-worth-en-956x440.png' });
  await tapSel(page, cdp, '[data-ws="x"]');
  await goTo(page, 'meadow', [['flour', 0]]);
  await page.waitForTimeout(500);
  await tapSel(page, cdp, '#tf-shop-chip');
  // I-H11: under load the window first shows the last station (kiln) and the bakery tab appears a beat later, so re-tap it until the title follows.
  await expect.poll(async () => {
    const h = (await page.locator('#tf-workshop h3').textContent()) ?? '';
    if (!h.includes('Bakery') && await page.locator('[data-ws="tab"][data-id^="bakery:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="bakery:"]');
    return h;
  }, { timeout: 15_000, intervals: [300, 600, 1000] }).toContain('Bakery');
  await expect(page.locator('[data-ws-hint]')).toContainText('Mill');
  await expect(page.locator('[data-ws="start"]')).toBeDisabled();
  await expect(page.locator('[data-ws-worth]')).toContainText('At the exchange'); // IP5: bread is an exchange good now
  await page.screenshot({ path: 'docs/shots/items-ip4-hint-en-956x440.png' });
  await tapSel(page, cdp, '[data-ws="x"]');
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(300);
  await tapSel(page, cdp, '#tf-shop-chip');
  if (await page.locator('[data-ws="tab"][data-id^="bakery:"]').count()) await tapSel(page, cdp, '[data-ws="tab"][data-id^="bakery:"]');
  await expect(page.locator('[data-ws-hint]')).toContainText('Мельница');
  await page.screenshot({ path: 'docs/shots/items-ip4-hint-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
