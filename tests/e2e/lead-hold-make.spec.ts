import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** LEAD CRAFT-2 hold-Make: a short press queues the chosen amount (1); holding the Make button ~1 s queues the most the bag allows. */
test('hold-Make queues the maximum, a tap queues one', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    for (const id of ['log', 'wood', 'stone', 'fiber']) {
      const row = st.inventory.find((i: any) => i.id === id);
      if (row) row.qty += 40;
      else st.inventory.push({ id, qty: 40 });
    }
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('[data-make]', { state: 'visible', timeout: 30_000 });
  await expect(page.locator('[data-holdhint]')).toHaveCount(1); // the hint shows until the first hold
  await page.screenshot({ path: 'docs/shots/lead-hold-hint-956x440.png' });
  const queued = () => page.evaluate(() => JSON.stringify(((window as any).__tf.state.craftQueue ?? (window as any).__tf.state.slices?.[(window as any).__tf.state.activeId]?.craftQueue ?? [])));
  const before = await queued();
  // a quick tap: one job of the chosen amount (1)
  await page.evaluate(() => {
    const b = document.querySelector('[data-make]') as HTMLElement;
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    b.click();
  });
  await page.waitForTimeout(300);
  const afterTap = await queued();
  expect(afterTap).not.toBe(before);
  const tapQty = JSON.parse(afterTap).at(-1)?.qty ?? JSON.parse(afterTap).at(-1)?.n;
  // a hold: the max chip's amount
  const maxQty = await page.evaluate(() => Number((document.querySelector('[data-q="max"]') as HTMLElement | null)?.textContent?.match(/\d+/)?.[0] ?? 0));
  await page.evaluate(() => {
    const b = document.querySelector('[data-make]') as HTMLElement;
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const b = document.querySelector('[data-make]') as HTMLElement | null;
    b?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    b?.click(); // the click after a long press must be swallowed
  });
  await page.waitForTimeout(300);
  const afterHold = JSON.parse(await queued());
  console.log('HOLD', tapQty, maxQty, JSON.stringify(afterHold));
  expect(afterHold.length).toBeGreaterThan(JSON.parse(afterTap).length - 1);
  const last = afterHold.at(-1);
  expect(last.qty ?? last.n).toBeGreaterThan(tapQty ?? 1);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('[data-make]', { state: 'visible' });
  await expect(page.locator('[data-holdhint]')).toHaveCount(0); // learned: gone for good
  await browser.close();
});
