import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-F2 at 956x440 touch: Ridge → Workshops → 📋 opens «Production». A forge job of mine runs, the forge's tools are
 * worn, a box waits at the smelter: Mine tab shows both with the job's bar, the worn-tools blocker with Repair / Smith, the
 * box with Claim; the best-job card says where to make what and where to sell it. Real taps: Smith repairs, «Claim all
 * here» empties my boxes in this village, Cancel returns the job, «All» lists every workshop, a far one offers «Route».
 * I-F3: far sales show the courier's pay (🐎 −N). I-F4: goods waiting in another village → «📋 Production ⚠ N» dock chip.
 * Shots: docs/shots/items-if2-board-{en,ru}-956x440.png, items-if2-board-all-en-956x440.png, items-if4-prod-chip-en-956x440.png.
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

test('I-F2: production board — my jobs, blockers with fixes, claim all, all workshops, route', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const site = await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = tf.state;
    if (s.story) s.story.card = null;
    const v = s.villages.find((x: { id: string }) => x.id === 'ridge') ?? s.villages[0];
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    for (const h of s.horses ?? []) if (Math.hypot(h.x - v.center.x, h.z - v.center.z) < 40) h.x += 80;
    s.coins = Math.max(s.coins, 300);
    s.inventory = s.inventory.filter((x: { id: string }) => x.id !== 'scrap' && x.id !== 'charcoal' && x.id !== 'ingot');
    s.inventory.push({ id: 'scrap', qty: 20 }, { id: 'charcoal', qty: 20 }, { id: 'ingot', qty: 8 });
    const forge = `forge:${v.id}`;
    tf.command({ type: 'jobStart', site: forge, units: 4, txId: 'if2-a' });
    s.market.prod.wear = { [forge]: 25 };
    ((s.market.prod.box[s.activeId] ??= {})[`smelter:${v.id}`] ??= {}).ingot = 3;
    return forge;
  });
  await tapSel(page, cdp, '#tf-shop-chip');
  await tapSel(page, cdp, '#tf-workshop [data-items-board]');
  const board = page.locator('#tf-prod');
  await expect(board).toBeVisible();
  await expect(board.locator('.bd-tab.on')).toContainText('Mine');
  const forgeCard = board.locator(`[data-bd-site="${site}"]`);
  await expect(forgeCard).toBeVisible();
  await expect(forgeCard.locator('[data-bd-job]')).toHaveCount(1);
  await expect(forgeCard.locator('[data-bd-block="tools"]')).toContainText(/Tools 25%/);
  await expect(forgeCard.locator('[data-bd="smith"]')).toBeEnabled();
  const smeltCard = board.locator('[data-bd-site^="smelter:"]');
  await expect(smeltCard.locator('[data-bd-box]')).toContainText(/×3/);
  await expect(board.locator('[data-bd="claimAll"]')).toContainText(/Claim all here \(1\)/);
  await expect(board.locator('[data-bd-best]')).toContainText(/Best job now/);
  await expect(board.locator('[data-bd-best] [data-bd="open"], [data-bd-best] [data-bd="guide"]')).toHaveCount(1);
  await page.screenshot({ path: 'docs/shots/items-if2-board-en-956x440.png' });

  // the smith fixes the forge from the board
  const c0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins as number);
  await tapSel(page, cdp, `#tf-prod [data-bd-site="${site}"] [data-bd="smith"]`);
  await expect.poll(() => page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.state.market.prod.wear[id], site)).toBe(100);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.coins as number)).toBeLessThan(c0);
  await expect(forgeCard.locator('[data-bd-block="tools"]')).toHaveCount(0);

  // claim all here takes the smelter box into the bag
  const ing0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string }) => x.id === 'ingot').reduce((a: number, x: { qty: number }) => a + x.qty, 0));
  await tapSel(page, cdp, '#tf-prod [data-bd="claimAll"]');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string }) => x.id === 'ingot').reduce((a: number, x: { qty: number }) => a + x.qty, 0)))
    .toBe(ing0 + 3);
  await expect(board.locator('[data-bd="claimAll"]')).toHaveCount(0);

  // RU
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await expect(board.locator('.bd-tab.on')).toContainText('Мои');
  await page.screenshot({ path: 'docs/shots/items-if2-board-ru-956x440.png' });
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);

  // Cancel from the board: the job's reserved inputs come back, the job row goes (and the live list stops moving)
  const sc0 = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string }) => x.id === 'scrap').reduce((a: number, x: { qty: number }) => a + x.qty, 0));
  await tapSel(page, cdp, `#tf-prod [data-bd-site="${site}"] [data-bd="cancel"]`);
  await expect(forgeCard.locator('[data-bd-job]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.filter((x: { id: string }) => x.id === 'scrap').reduce((a: number, x: { qty: number }) => a + x.qty, 0))).toBeGreaterThanOrEqual(sc0);
  await page.evaluate((id) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    delete s.market.prod.box[s.activeId]; // nothing of mine left anywhere: «All» stays still while we tap
    return id;
  }, site);

  // All: every workshop of the world; a far one offers a route (compass chip), the sheet closes
  await tapSel(page, cdp, '#tf-prod [data-bd="tab"][data-id="all"]');
  const n = await board.locator('[data-bd-site]').count();
  expect(n).toBeGreaterThan(10);
  await expect(board.locator('[data-bd-rec]').first()).toBeVisible();
  // I-F3: goods sold in another village pay a courier — the line shows «🐎 −N» and the net after it
  await expect(board.locator('[data-bd-rec]', { hasText: '🐎 −' }).first()).toBeVisible();
  await page.screenshot({ path: 'docs/shots/items-if2-board-all-en-956x440.png' });
  const far = board.locator('.bd-s:not(.near) [data-bd="guide"]').first();
  const farSite = await far.getAttribute('data-site');
  await tapSel(page, cdp, `#tf-prod [data-bd="guide"][data-site="${farSite}"]`);
  await expect(board).toBeHidden();
  await expect(page.locator('#tf-guide-chip')).toBeVisible();

  // I-F4: goods of mine waiting in ANOTHER village → «📋 Production ⚠ 1» in the dock; a tap opens the board on «Mine»
  const chip = page.locator('#tf-prod-chip');
  await expect(chip).toBeHidden();
  await page.evaluate((fs) => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    ((s.market.prod.box[s.activeId] ??= {})[fs] ??= {}).plank = 4;
  }, farSite);
  await expect(chip).toBeVisible({ timeout: 5000 });
  await expect(chip).toContainText(/Production ⚠ 1/);
  await page.screenshot({ path: 'docs/shots/items-if4-prod-chip-en-956x440.png' });
  await tapSel(page, cdp, '#tf-prod-chip');
  await expect(board).toBeVisible();
  await expect(board.locator('.bd-tab.on')).toContainText('Mine');
  await expect(board.locator(`[data-bd-site="${farSite}"] [data-bd-box]`)).toContainText(/×4/);
  await expect(chip).toBeHidden();
  expect(errs).toEqual([]);
  await browser.close();
});
