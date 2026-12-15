/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD MAP-REAL-3: the HUD minimap shows the real terrain (a dim local relief tile, heading-up) under its marks, in
 * v1 and v2; the tile is rebuilt after the player travels; ?relief=0 keeps the flat disc. 956x440 emulated touch.
 * MAP-REAL-4: in v2 the trails and rivers are baked into the tile; a north letter («С» / "N") turns with the minimap.
 * Shots: docs/shots/world-map-real-minimap-{v1,v2,flat,v2-ru}-956x440.png.
 */
async function open(q: string) {
  const { browser, page } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
  });
  return { browser, page };
}
/** Luminance spread inside the minimap disc (the flat disc is one dark colour + a faint grid). */
const discSpread = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const c = document.getElementById('minimap') as HTMLCanvasElement;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const r = c.width * 0.3; // inside the frame, avoid the bronze rim
    const ls: number[] = [];
    for (let y = 0; y < c.height; y += 2)
      for (let x = 0; x < c.width; x += 2) {
        if (Math.hypot(x - c.width / 2, y - c.height / 2) > r) continue;
        const i = (y * c.width + x) * 4;
        ls.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
      }
    const m = ls.reduce((a, b) => a + b, 0) / ls.length;
    // the ground only: drop the light marks (resource / animal dots, icons) and measure how much the background varies
    const bg = ls.filter((l) => l < 130);
    const mb = bg.reduce((a, b) => a + b, 0) / bg.length;
    const sdBg = Math.sqrt(bg.reduce((a, b) => a + (b - mb) ** 2, 0) / bg.length);
    return { relief: c.dataset.relief ?? '', mean: m, sdBg };
  });

test('MAP-REAL-3: the minimap shows the terrain relief (v1 + v2), rebuilt after travel; ?relief=0 flat', async () => {
  test.setTimeout(300_000);
  // v1 family world
  let { browser, page } = await open('');
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 60_000, polling: 250 });
  await page.waitForTimeout(400);
  const v1 = await discSpread(page);
  console.log('MAP-REAL-3 v1', JSON.stringify(v1), JSON.stringify(await page.evaluate(() => (window as any).__tfMiniRelief)));
  expect(v1.relief).toBe('1');
  expect(v1.mean, 'still a dark HUD disc: light marks stay readable').toBeLessThan(110);
  const t1 = await page.evaluate(() => (window as any).__tfMiniRelief);
  expect(t1.tileSd, 'the drawn tile has hills (light and shade), not one colour').toBeGreaterThan(4);
  await page.screenshot({ path: 'docs/shots/world-map-real-minimap-v1-956x440.png' });
  // travel 150 m: a new tile is built round the new place
  const before = await page.evaluate(() => (window as any).__tfMiniRelief.builds as number);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x += 150;
    p.y = tf.game.heightAt(p.x, p.z) + 0.2;
  });
  await page.waitForFunction((b) => (window as any).__tfMiniRelief.builds > b, before, { timeout: 60_000, polling: 250 });
  const moved = await page.evaluate(() => ({ s: (window as any).__tfMiniRelief, x: (window as any).__tf.state.player.position.x }));
  expect(Math.abs(moved.s.cx - moved.x)).toBeLessThan(110);
  await browser.close();

  // v2 world
  ({ browser, page } = await open('?world=2'));
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 60_000, polling: 250 });
  await page.waitForTimeout(400);
  const v2 = await discSpread(page);
  const s2 = await page.evaluate(() => (window as any).__tfMiniRelief);
  console.log('MAP-REAL-3 v2', JSON.stringify(v2), JSON.stringify(s2));
  expect(v2.relief).toBe('1');
  expect(s2.roadPx, 'MAP-REAL-4: trails baked into the v2 tile').toBeGreaterThan(100);
  expect(s2.riverPx, 'MAP-REAL-4: rivers baked into the v2 tile').toBeGreaterThan(20);
  const mf = await page.evaluate(() => (window as any).__tfMapFields);
  console.log('MAP-REAL-11 minimap fields', JSON.stringify(mf));
  expect(mf.mini, 'MAP-REAL-11: the Meadow fields on the camp tile').toBeGreaterThan(0);
  expect(String(s2.north).startsWith('N@')).toBe(true);
  // the north letter turns with the heading-up minimap: half a turn moves it to the other side of the centre
  const n0 = String(s2.north).split('@')[1]!.split(',').map(Number);
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.player.yaw += Math.PI;
  });
  await page.waitForTimeout(1500);
  const n1 = String(await page.evaluate(() => (window as any).__tfMiniRelief.north)).split('@')[1]!.split(',').map(Number);
  const mid = await page.evaluate(() => (document.getElementById('minimap') as HTMLCanvasElement).width / 2);
  expect(Math.hypot(n1[0]! + n0[0]! - 2 * mid, n1[1]! + n0[1]! - 2 * mid), 'opposite the centre after half a turn').toBeLessThan(6);
  await page.screenshot({ path: 'docs/shots/world-map-real-minimap-v2-956x440.png' });
  // RU: «С»
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-act="lang"]')?.click()); // EN → RU (top-right button)
  await page.waitForTimeout(1200);
  const ru = await page.evaluate(() => ({ north: (window as any).__tfMiniRelief.north as string, lang: document.documentElement.lang }));
  console.log('MAP-REAL-4 ru', JSON.stringify(ru));
  expect(ru.north.startsWith('С@'), 'RU: «С» (север)').toBe(true);
  await page.screenshot({ path: 'docs/shots/world-map-real-minimap-v2-ru-956x440.png' });
  // MAP-REAL-6: in Old Pinewood the tile is wooded (woodland green + canopy dots); camp's tile has far fewer woods
  const woodsCamp = s2.woodsPx as number;
  const b2 = await page.evaluate(() => (window as any).__tfMiniRelief.builds as number);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = -320;
    p.z = -255;
    p.y = tf.game.heightAt(p.x, p.z) + 0.2;
  });
  await page.waitForFunction((b) => (window as any).__tfMiniRelief.builds > b && (window as any).__tfMiniRelief.ready, b2, { timeout: 90_000, polling: 250 });
  await page.waitForTimeout(600);
  const sf = await page.evaluate(() => (window as any).__tfMiniRelief);
  console.log('MAP-REAL-6 forest', woodsCamp, JSON.stringify(sf));
  expect(sf.woodsPx, 'woods in the forest tile').toBeGreaterThan(8000);
  await page.screenshot({ path: 'docs/shots/world-map-real-minimap-forest-956x440.png' });
  await browser.close();

  // flat disc
  ({ browser, page } = await open('?relief=0'));
  await page.waitForTimeout(4000);
  const flat = await discSpread(page);
  console.log('MAP-REAL-3 flat', JSON.stringify(flat));
  await page.screenshot({ path: 'docs/shots/world-map-real-minimap-flat-956x440.png' });
  expect(flat.relief).not.toBe('1');
  expect(v1.mean, 'the terrain tile lies under the marks (the flat disc is near black)').toBeGreaterThan(flat.mean + 8);
  await browser.close();
});
