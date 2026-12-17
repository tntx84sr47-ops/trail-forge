import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import path from 'node:path';

/**
 * GFX-45 «the icon shows wear» at 956x440: the same tools and garments at full, 45 %, 15 % and 0 durability. Above half
 * an icon is clean; below half metal shows rust speckles and leather / cloth grime and dust; a broken one is cracked.
 * The overlay is masked by the icon's own picture (no draw calls).
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const IDS = ['axe', 'sickle', 'work_gloves', 'saddle'];
const FR = [1, 0.45, 0.15, 0];
const REPAIR = '/@fs' + path.resolve('shared/repair.ts'); // run from the repo root; the dev server serves it: the game's own itemMax

test('GFX-45: bag icons show the wear of the item', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.evaluate(async ({ ids, fr, repair }) => {
    const { itemMax } = (await import(repair)) as { itemMax: (id: string, g: number) => number };
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const inv = tf.state.inventory;
    inv.length = 0;
    for (const id of ids) for (const f of fr) inv.push({ id, qty: 1, uid: `w45_${id}_${f}`, g: 2, dur: Math.round(f * itemMax(id, 2)) });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  }, { ids: IDS, fr: FR, repair: REPAIR });
  await page.waitForTimeout(600);
  const res = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#panel [data-inv]')].map((el) => {
    const w = el.querySelector<HTMLElement>('.it-wear');
    return { inv: el.dataset.inv, band: w?.dataset.wear ?? null, src: w?.style.getPropertyValue('--src') ?? '' };
  }));
  // per item: clean at full; 45 % band 1, 15 % band 2, 0 band 3 (cracked)
  expect(res.map((r) => r.band)).toEqual(IDS.flatMap(() => [null, '1', '2', '3']));
  expect(res[1]!.src).toMatch(/icons\/axe\.(png|webp|avif)/); // a worn T-34 item is drawn framed with its painted PNG
  expect(res[9]!.src).toMatch(/icons\/baked\/work_gloves/);
  await page.screenshot({ path: 'docs/shots/gfx45-icon-wear.png' });
  // the item card (48 px icon) of a badly worn work glove and of the broken saddle
  for (const [inv, shot] of [[10, 'gfx45-icon-wear-card-gloves'], [15, 'gfx45-icon-wear-card-broken']] as const) {
    await page.locator(`#panel [data-inv="${inv}"]`).click();
    await page.locator('[data-items-card]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-items-card] .it-wear')).toHaveCount(2); // the 48 and 24 px icons
    await page.screenshot({ path: `docs/shots/${shot}.png` });
  }
  expect(errors).toEqual([]);
  await browser.close();
});
