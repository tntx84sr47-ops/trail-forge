import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * (base: items-if5-chains.spec.ts) ITEMS I-G4 at 956x440 touch: Ridge, my smelter box holds 6 ingots. Workshops → Forge shows «📦 From my boxes here»;
 * real taps: that source, «🔁 1», ×1, Start → the forge job takes its ingots from the smelter box (the bag keeps its own),
 * holds the wage for both batches, and the 📋 board shows the order with 🔁. Shots: docs/shots/items-if5-chain-{en,ru}-956x440.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { tick(dt: number): void; heightAt(x: number, z: number): number }; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { state: 'visible', timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(300);
}

test('I-G4: chain card kiln → smelter → forge; the waiting forge points at the smelter', async () => {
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
    const vil = s.villages.find((x: { id: string }) => x.id === 'ridge');
    s.player.position.x = vil.center.x;
    s.player.position.z = vil.center.z;
    s.player.position.y = tf.game.heightAt(vil.center.x, vil.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - vil.center.x, h.z - vil.center.z) < 40) h.x += 80;
    s.coins = Math.max(s.coins, 300);
    s.market.prod ??= { seq: 0, t: s.simTime, jobs: [], box: {} };
    const b = (s.market.prod.box[s.activeId] ??= {});
    (b['smelter:ridge'] ??= {}).ingot = 2;
    (b['kiln:ridge'] ??= {}).charcoal = 3;
    tf.command({ type: 'jobStart', site: 'forge:ridge', units: 1, recipe: 'craft_iron_sheet', src: 'box', repeat: 2, txId: 'e2e-g4-1' });
    const j = s.market.prod.jobs.find((x: { site: string }) => x.site === 'forge:ridge');
    j.done = j.units; // its first batch is made: the next one finds no ingots in my boxes → it waits
    j.state = 'running';
  });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.market.prod.jobs.find((x: { site: string }) => x.site === 'forge:ridge')?.state), { timeout: 15_000 })
    .toBe('starved');
  await tapSel(page, cdp, '#tf-prod-chip');
  const card = page.locator('#tf-prod [data-bd-chain="ridge"]');
  await expect(card).toContainText('Chain');
  await expect(card.locator('[data-bd-step]')).toHaveCount(3);
  await expect(card.locator('[data-bd-link="charcoal"]')).toHaveAttribute('data-have', '3');
  await expect(card.locator('[data-bd-link="ingot"]')).toHaveClass(/short/);
  await expect(card.locator('[data-bd-step="smelter"]')).toHaveClass(/fix/);
  await expect(card.locator('[data-bd-chain-fix="smelter:ridge"]')).toContainText('start the');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig4-chain-en-956x440.png' });
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(card).toContainText('Цепочка');
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ig4-chain-ru-956x440.png' });
  // the fix opens the smelter in the Workshops sheet
  await tapSel(page, cdp, '#tf-prod [data-bd-chain-fix="smelter:ridge"] [data-bd="open"]');
  await expect(page.locator('#tf-workshop')).toBeVisible();
  await expect(page.locator('#tf-workshop [data-ws="tab"][data-id="smelter:ridge"]')).toHaveClass(/on/);
  expect(errs).toEqual([]);
  await browser.close();
});
