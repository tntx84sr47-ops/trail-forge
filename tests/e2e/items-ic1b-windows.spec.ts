import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-C1b at 956x440 (bounding boxes + hit tests, SwiftShader: browser layout only, no phone claim):
 * - craft sheet: its ✕ was under the top action buttons (a tap on ✕ hit the language chip) → ✕ is the topmost element at
 *   its centre, the sheet does not intersect the top actions, the tile list scrolls to its last tile inside the viewport;
 * - horse bar up: item toasts no longer sit behind it;
 * - repair window: inside the viewport, its ✕ is the topmost element at its centre.
 */
const VP = { width: 956, height: 440 };
type Box = { x: number; y: number; width: number; height: number };
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const hit = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
const topmostIs = (page: Page, sel: string) =>
  page.evaluate((q) => {
    const e = document.querySelector(q) as HTMLElement;
    const r = e.getBoundingClientRect();
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!at && (at === e || e.contains(at));
  }, sel);
const inVp = (b: Box) => b.x >= 0 && b.y >= 0 && b.x + b.width <= VP.width + 0.5 && b.y + b.height <= VP.height + 0.5;

test('I-C1b: craft ✕ reachable, horse bar vs toasts, repair window (956x440)', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    for (const id of ['wood', 'stone', 'fiber', 'hide', 'scrap', 'cloth', 'leather', 'rope']) {
      const r = st.inventory.find((x: { id: string; uid?: string }) => x.id === id && !x.uid);
      if (r) r.qty = 60;
      else st.inventory.push({ id, qty: 60 });
    }
  });
  await page.waitForTimeout(600);

  // 1) Craft sheet.
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('#panel[data-craft="1"] .pn-x');
  await page.waitForTimeout(400);
  expect(hit(await box(page, '.top-actions'), await box(page, '#panel')), 'craft sheet vs top actions').toBe(false);
  expect(await topmostIs(page, '#panel .pn-x'), 'craft ✕ on top').toBe(true);
  expect(inVp(await box(page, '#panel'))).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-ic1b-craft-956x440.png' });
  await page.evaluate(() => {
    const l = document.querySelector('#panel .cs-list') as HTMLElement;
    l.scrollTop = l.scrollHeight;
  });
  await page.waitForTimeout(200);
  const list = await box(page, '#panel .cs-list');
  const last = (await page.locator('#panel .cs-list > *').last().boundingBox())!;
  expect(last.y + last.height, 'last tile reachable').toBeLessThanOrEqual(list.y + list.height + 1);
  expect(list.y + list.height).toBeLessThanOrEqual(VP.height + 0.5);
  await page.locator('#panel .pn-x').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.panel)).toBe(null);

  // 2) Horse bar + a real craft toast.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const h = st.horses.find((x: { tamed?: boolean }) => x.tamed) ?? st.horses[0];
    Object.assign(h, { tamed: true, summoned: true, mounted: true, x: st.player.position.x + 1.5, z: st.player.position.z + 1.5 });
    st.player.mounted = true;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
  });
  await page.waitForSelector('#tf-horse-aa:not([hidden])', { timeout: 10_000 });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'craftQueue', recipeId: 'craft_rope', qty: 1 }));
  await page.waitForSelector('.toast-stack > *', { timeout: 5_000 });
  const bar = await box(page, '#tf-horse-aa');
  // I-D7: read every toast box in ONE in-page pass — the stack re-renders, so separate Playwright calls could see a detached
  // node (null box) and fail although nothing overlaps
  // I-H4: craft toasts are short and replace each other; poll (and re-queue a rope) until one is caught on screen
  const readToasts = () => page.evaluate(() => [...document.querySelectorAll('.toast-stack > *')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }).filter((r) => r.width > 0 && r.height > 0));
  let toasts = await readToasts();
  for (let i = 0; i < 20 && !toasts.length; i++) {
    if (i % 5 === 4) await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'craftQueue', recipeId: 'craft_rope', qty: 1 }));
    await page.waitForTimeout(100);
    toasts = await readToasts();
  }
  expect(toasts.length, 'at least one toast on screen').toBeGreaterThan(0);
  for (const tb of toasts) expect(hit(tb, bar), 'toast vs horse bar').toBe(false);
  await page.screenshot({ path: 'docs/shots/items-ic1b-horse-toast-956x440.png' });

  // 3) Repair window from the bag card.
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.player.mounted = false;
    tf.state.inventory.push({ id: 'axe', qty: 1, uid: 'ic1b_a', g: 2, dur: 3 }, { id: 'pick', qty: 1, uid: 'ic1b_p', g: 3, dur: 0 });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  const i = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.findIndex((r: { uid?: string }) => r.uid === 'ic1b_a'));
  await page.locator(`[data-inv="${i}"]`).click();
  await page.locator('[data-items-card] [data-items-repair]').first().click();
  await page.waitForSelector('#itemsOv:not([hidden]) .io-box');
  await page.waitForTimeout(300);
  expect(inVp(await box(page, '#itemsOv .io-box')), 'repair window in viewport').toBe(true);
  expect(await topmostIs(page, '#itemsOv .io-x'), 'repair ✕ on top').toBe(true);
  await page.screenshot({ path: 'docs/shots/items-ic1b-repair-956x440.png' });
  expect(errs, errs.join('\n')).toEqual([]);
  await browser.close();
});
