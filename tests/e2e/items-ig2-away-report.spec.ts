import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-G2 at 956x440 touch: the journal holds 3 sawmill batches + 1 forge batch made while I was away, the forge in
 * another village went dull, and my planks wait there. The dock chip says «📋 Production ⚠ 1 · ✅ 4»; a real tap opens
 * the board with the «While you were away» card (made, wages, the dull tools with ➜ Route); «✓ Got it» clears it and
 * moves nothing. Kid mode shows the made goods as tiles. Shots: docs/shots/items-ig2-away-{en,ru,kid}-956x440.png.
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
/** Write the journal as the server would have while I was away (3 + 1 batches, a forge elsewhere went dull). */
function seed(page: Page, fresh = true) {
  return page.evaluate((fresh) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    const here = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    const far = s.villages.find((x: { id: string }) => x.id !== here.id && x.id === 'lakeside') ?? s.villages.find((x: { id: string }) => x.id !== here.id);
    const p = (s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} });
    const t = s.simTime;
    p.log ??= {};
    p.log[s.activeId] = [
      { t: t - 3000, k: 'done', site: `sawmill:${far.id}`, item: 'plank', n: 18, b: 3, w: 9 },
      { t: t - 1200, k: 'worn', site: `sawmill:${far.id}` },
      { t: t - 600, k: 'done', site: `sawmill:${here.id}`, item: 'plank', n: 4, b: 1, w: 2 },
    ];
    (p.wear ??= {})[`sawmill:${far.id}`] = 35;
    ((p.box[s.activeId] ??= {})[`sawmill:${far.id}`] ??= {}).plank = 18; // goods wait in the other village → the chip shows
    if (fresh && p.seen) delete p.seen[s.activeId];
    return { here: here.id as string, far: far.id as string };
  }, fresh);
}

test('I-G2: «while you were away» on the production board; Got it clears it', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const vil = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    s.player.position.x = vil.center.x;
    s.player.position.z = vil.center.z;
    s.player.position.y = tf.game.heightAt(vil.center.x, vil.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - vil.center.x, h.z - vil.center.z) < 40) h.x += 80;
    s.simTime = Math.max(s.simTime, 4000);
  });
  const ids = await seed(page);
  await expect(page.locator('#tf-prod-chip')).toContainText('✅ 4', { timeout: 15_000 });
  await tapSel(page, cdp, '#tf-prod-chip');
  const card = page.locator('#tf-prod [data-bd-away]');
  await expect(card).toContainText('News from the workshops'); // never looked before: no «since» yet
  await expect(card.locator('[data-bd-made="4"]')).toContainText('×22');
  await expect(card.locator('[data-bd-made]')).toContainText('wages 11');
  await expect(card.locator(`[data-bd-wait="worn"][data-site="sawmill:${ids.far}"]`)).toContainText('tools went dull');
  await expect(card.locator('[data-bd-wait="worn"] [data-bd="guide"]')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/items-ig2-away-en-956x440.png' });
  const before = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return JSON.stringify([s.coins, s.inventory, s.market.prod.box]);
  });
  await tapSel(page, cdp, '#tf-prod [data-bd="seen"]');
  await expect(page.locator('#tf-prod [data-bd-away]')).toHaveCount(0);
  const after = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { moved: JSON.stringify([s.coins, s.inventory, s.market.prod.box]), seen: s.market.prod.seen?.[s.activeId] ?? null };
  });
  expect(after.moved).toBe(before);
  expect(after.seen).not.toBeNull();
  // RU: new events after «Got it» show again
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    s.simTime += 900;
  });
  await seed(page, false);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(page.locator('#tf-prod [data-bd-away]')).toContainText('Пока тебя не было', { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/items-ig2-away-ru-956x440.png' });
  // kid mode: tiles, one big OK
  await page.evaluate(() => {
    (window as unknown as { __tf: TF }).__tf.state.childMode = true;
  });
  await expect(page.locator('#tf-prod.kid [data-bd-away] .bd-kid > span')).toHaveCount(1, { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/items-ig2-away-kid-956x440.png' });
  await tapSel(page, cdp, '#tf-prod [data-bd="seen"]');
  await expect(page.locator('#tf-prod [data-bd-away]')).toHaveCount(0);
  expect(errs).toEqual([]);
  await browser.close();
});
