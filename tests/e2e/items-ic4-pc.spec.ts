import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * ITEMS I-C4 on a PC (desktop context, real mouse + keyboard): the bag / craft / market buttons show their bound key in
 * the hover title; M toggles the market window; in the horse saddlebag Shift + click moves the whole stack in, dragging
 * a tile to the other column moves the whole stack back, and a stack too heavy for the horse moves only what fits.
 */
type TF = { state: any; command(c: unknown): unknown }; // eslint-disable-line @typescript-eslint/no-explicit-any
const qty = (page: Page, where: 'bag' | 'horse', id: string) =>
  page.evaluate(
    ([w, i]) => {
      const st = (window as unknown as { __tf: TF }).__tf.state;
      const rows = w === 'bag' ? st.inventory : (st.horses.find((h: { tamed?: boolean }) => h.tamed)?.bag ?? []);
      return (rows as { id: string; qty: number; uid?: string }[]).filter((r) => r.id === i && !r.uid).reduce((a, r) => a + r.qty, 0);
    },
    [where, id] as const,
  );

test('I-C4: key hints, M market, saddlebag Shift+click / drag / weight cut', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1&desk=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('rotateGate')?.setAttribute('hidden', '');
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.panel = null;
  });

  // key hints in the hover titles
  await page.locator('[data-act="bag"]').hover();
  await expect(page.locator('[data-act="bag"]')).toHaveAttribute('title', 'Backpack (Tab / I)');
  await page.locator('[data-act="craft"]').hover();
  await expect(page.locator('[data-act="craft"]')).toHaveAttribute('title', 'Craft (X)');

  // M opens and closes the market window
  await page.mouse.move(640, 300);
  await page.keyboard.press('KeyM');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe('market');
  await page.keyboard.press('KeyM');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe(null);

  // saddlebag: a tamed horse next to us, 12 fiber and a big pile of stone in the bag
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory = [
      { id: 'fiber', qty: 12 },
      { id: 'stone', qty: 400 },
    ];
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed) ?? st.horses[0];
    Object.assign(h, { tamed: true, summoned: true, x: st.player.position.x + 1.5, z: st.player.position.z + 1.5, y: st.player.position.y, bag: [], bagWeight: 0 });
    // the horse bar hides under any window, dialog or quest scene
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    st.panel = null;
  });
  // LEAD 2026-12-07: on foot the mount bar is folded to one chip — open it like a player does
  await page.waitForSelector('#tf-horse-aa [data-ha="toggle"]', { state: 'visible', timeout: 15_000 });
  await page.locator('#tf-horse-aa [data-ha="toggle"]').click();
  await page.waitForSelector('#tf-horse-aa [data-ha="bag"]', { state: 'visible', timeout: 15_000 });
  await page.locator('#tf-horse-aa [data-ha="bag"]').click();
  await page.waitForSelector('#tf-horse-bag [data-hb="put"][data-id="fiber"]', { state: 'visible', timeout: 15_000 });

  // the saddlebag tile tooltip names the whole-stack moves
  await page.locator('#tf-horse-bag [data-hb="put"][data-id="fiber"]').hover();
  await page.mouse.move((await page.locator('#tf-horse-bag [data-hb="put"][data-id="fiber"]').boundingBox())!.x + 8, (await page.locator('#tf-horse-bag [data-hb="put"][data-id="fiber"]').boundingBox())!.y + 8);
  await expect(page.locator('#tf-tip')).toContainText('Shift+click or drag — whole stack');

  await page.locator('#tf-horse-bag [data-hb="put"][data-id="fiber"]').click({ modifiers: ['Shift'] });
  await expect.poll(() => qty(page, 'horse', 'fiber')).toBe(12);
  expect(await qty(page, 'bag', 'fiber')).toBe(0);
  await page.screenshot({ path: 'docs/shots/items-ic4-saddlebag-1280x720.png' });

  // drag the saddlebag tile back to "You" = whole stack back
  await page.waitForSelector('#tf-horse-bag [data-hb="take"][data-id="fiber"]', { state: 'visible' });
  const src = (await page.locator('#tf-horse-bag [data-hb="take"][data-id="fiber"]').boundingBox())!;
  const dst = (await page.locator('#tf-horse-bag [data-hb="you"]').boundingBox())!;
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + src.width / 2 - 20, src.y + src.height / 2 + 5, { steps: 4 });
  await page.mouse.move(dst.x + dst.width / 2, dst.y + Math.min(20, dst.height / 2), { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => qty(page, 'bag', 'fiber')).toBe(12);
  expect(await qty(page, 'horse', 'fiber')).toBe(0);

  // a stack too heavy for the horse: Shift + click moves only what fits, the rest stays in the bag
  await page.locator('#tf-horse-bag [data-hb="put"][data-id="stone"]').click({ modifiers: ['Shift'] });
  // cap 40 kg (no pack saddle), stone 1 kg in the player's weight table → 40 stones
  await expect.poll(() => qty(page, 'horse', 'stone')).toBe(40);
  expect(await qty(page, 'bag', 'stone')).toBe(400 - 40);
  const w = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.horses.find((x: { tamed?: boolean }) => x.tamed).bagWeight as number);
  expect(w).toBeLessThanOrEqual(40);
  await browser.close();
});
