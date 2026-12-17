import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

/**
 * GFX-47 «the hotbar shows tool condition» at 956x440: the tool slots show the GFX-45 wear look and a condition strip
 * once a tool is below half (amber, orange ≤ 25 %, red ≤ 10 % and broken); a fresh tool stays clean; a repair
 * clears it. The hud re-renders the hotbar on a selection change: the decoration comes back by itself.
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const REPAIR = '/@fs' + path.resolve('shared/repair.ts'); // run from the repo root: the game's own itemMax
const SET: [string, number][] = [['sickle', 1], ['axe', 0.3], ['pick', 0.15], ['knife', 0.06], ['hammer', 0]];

test('GFX-47: hotbar tool slots show wear and a condition strip', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.evaluate(async ({ set, repair }) => {
    document.getElementById('tutSkip')?.click();
    const { itemMax } = (await import(repair)) as { itemMax: (id: string, g: number) => number };
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory = st.inventory.filter((r: { id: string }) => !set.some(([id]) => id === r.id));
    st.hotbar = set.map(([id]) => id);
    st.hotbarIndex = 0;
    for (const [id, f] of set) st.inventory.push({ id, qty: 1, eq: 1, uid: `hbw_${id}`, g: 1, dur: Math.round(f * itemMax(id, 1)) });
  }, { set: SET, repair: REPAIR });
  const read = () => page.evaluate(() => {
    const w = (window as unknown as { __tfHotbarWear: { bands: number[]; refreshes: number } }).__tfHotbarWear;
    const btns = [...document.querySelectorAll<HTMLElement>('#hotbar [data-h]')].slice(0, 5);
    return {
      bands: w.bands.slice(0, 5),
      strips: btns.map((b) => !!b.querySelector('.hbw-strip')),
      overlays: btns.map((b) => b.querySelector<HTMLElement>('.it-wear.hbw')?.dataset.wear ?? null),
      filters: btns.map((b) => !!b.querySelector<HTMLImageElement>('img.gi')?.style.filter),
    };
  });
  await expect.poll(async () => (await read()).bands.join(''), { timeout: 15_000 }).toBe('01234');
  let r = await read();
  // the knife may have no durability in this mode: it then has no strip, which is also right
  expect(r.strips).toEqual([false, true, true, r.bands[3]! > 0, true]);
  expect(r.overlays).toEqual([null, '1', '2', '2', '3']);
  expect(r.filters).toEqual([false, true, true, true, true]);
  await page.screenshot({ path: 'docs/shots/gfx47-hotbar-wear.png' });

  // hud.ts rebuilds the buttons when the selection changes: the decoration is re-applied
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.hotbarIndex = 2; });
  await page.locator('#hotbar [data-h="2"]').click();
  await expect.poll(async () => (await read()).overlays.join(','), { timeout: 10_000 }).toBe(',1,2,2,3');

  // a repaired axe is clean again
  await page.evaluate(async (repair) => {
    const { itemMax } = (await import(repair)) as { itemMax: (id: string, g: number) => number };
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory.find((x: { uid?: string }) => x.uid === 'hbw_axe').dur = itemMax('axe', 1);
  }, REPAIR);
  await expect.poll(async () => (await read()).bands[1], { timeout: 10_000 }).toBe(0);
  r = await read();
  expect(r.strips[1]).toBe(false);
  expect(r.filters[1]).toBe(false);
  expect(errors).toEqual([]);
  await browser.close();
});
