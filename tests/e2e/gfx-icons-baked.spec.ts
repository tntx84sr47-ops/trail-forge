import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * GFX-44 «painted icons» at 956x440: the bag holds items that used to show flat SVG icons (horse tack, bows and bolts,
 * tier-2 gear, materials) next to painted ones (axe, rope, leather). Each of them now loads its baked painted-style PNG
 * (icons/baked/<id>.png or its webp twin, 128 px), the painted PNGs are unchanged, and nothing falls back to the SVG.
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const BAKED = ['saddle', 'horseshoe', 'iron_stirrups', 'bow', 'arrow', 'crossbow_bolt', 'canvas_coat', 'work_gloves', 'rivet', 'iron_rod', 'canvas', 'slag'];
const PAINTED = ['rope', 'leather', 'ingot'];

test('GFX-44: flat-SVG items show their baked painted-style icon in the bag', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.evaluate(({ baked, painted }) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const inv = tf.state.inventory;
    inv.length = 0;
    for (const id of [...painted, ...baked]) inv.push({ id, qty: 1 });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  }, { baked: BAKED, painted: PAINTED });
  await page.waitForTimeout(800);
  const icons = await page.evaluate(async (ids) => {
    const out: Record<string, { src: string; w: number }> = {};
    for (const id of ids) {
      const img = document.querySelector<HTMLImageElement>(`#panel img.gi[data-gi="${id}"]`);
      if (!img) { out[id] = { src: '', w: 0 }; continue; }
      if (!img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
      out[id] = { src: img.getAttribute('src') ?? '', w: img.naturalWidth };
    }
    return out;
  }, [...BAKED, ...PAINTED]);
  for (const id of BAKED) {
    expect(icons[id]!.src, id).toMatch(new RegExp(`icons/baked/${id}\\.(png|webp|avif)`));
    expect(icons[id]!.w, `${id} loaded`).toBe(128);
  }
  for (const id of PAINTED) {
    expect(icons[id]!.src, id).toMatch(new RegExp(`icons/${id}\\.(png|webp|avif)`));
    expect(icons[id]!.w, `${id} loaded`).toBeGreaterThan(0);
  }
  await page.screenshot({ path: 'docs/shots/gfx44-icons-bag.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-44: ?bakedicons=0 shows the flat SVGs again (before/after)', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?bakedicons=0');
  await page.evaluate((ids) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.inventory.length = 0;
    for (const id of ids) tf.state.inventory.push({ id, qty: 1 });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  }, [...PAINTED, ...BAKED]);
  await page.waitForTimeout(800);
  const src = await page.evaluate(() => document.querySelector<HTMLImageElement>('#panel img.gi[data-gi="horseshoe"]')?.getAttribute('src') ?? '');
  expect(src).toMatch(/icons\/horseshoe\.svg/);
  await page.screenshot({ path: 'docs/shots/gfx44-icons-bag-before.png' });
  await browser.close();
});
