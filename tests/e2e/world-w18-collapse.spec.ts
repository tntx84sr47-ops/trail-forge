import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * W18 (P0 S-d2c2b7c, owner Q7): Rust-like collapse only in Hardcore; items are never deleted. 956x440 touch, SwiftShader.
 * Classic: the foundation goes, the wall above stays standing. Hardcore: the walls fall (also the Classic one left without
 * support) and their contents land as piles next to them (they never expire). Driven through the game commands (the build-panel taps are covered by q-features).
 */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

async function house(page: any) {
  await page.evaluate(() => {
    const t = (window as any).__tf;
    for (const id of ['wood', 'stone', 'scrap', 'fiber']) {
      const row = t.state.inventory.find((i: any) => i.id === id);
      if (row) row.qty = 200;
      else t.state.inventory.push({ id, qty: 200 });
    }
    t.command({ type: 'openPanel', panel: null });
    const p = t.state.player.position;
    const put = (id: string, dx: number, dz: number) => {
      const x = Math.round(p.x) + dx, z = Math.round(p.z) + dz;
      t.command({ type: 'setMat', mat: 'wood' });
      t.command({ type: 'buildSelect', id });
      const y = t.heightAt(x, z);
      t.state.build.ghostX = x; t.state.build.ghostY = y; t.state.build.ghostZ = z;
      t.state.build.canPlace = true;
      t.command({ type: 'buildPlace' });
    };
    put('foundation', 0, 4);
    put('wall', 2, 4);
    const wall = t.state.builds.filter((b: any) => b.id === 'wall' && b.owner).pop(); // the one just placed
    if (wall) wall.store = { slots: [{ id: 'stone', qty: 9 }, { id: 'rope', qty: 3 }, { id: 'axe', qty: 1, g: 3, dur: 40 }] };
    t.command({ type: 'openPanel', panel: null });
    t.command({ type: 'look', yaw: 0, pitch: -0.18 });
  });
}
/** Skip any story card, step back from the last house and look at it (yaw 0 = +z, the house is 4 m ahead). */
async function view(page: any) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /skip all|пропустить всё/i.test(x.textContent ?? '') && (x as HTMLElement).offsetParent);
    (b as HTMLButtonElement | undefined)?.click();
    const t = (window as any).__tf;
    const p = t.state.player.position;
    p.z -= 3;
    p.x += 1;
    p.y = t.heightAt(p.x, p.z) + 1;
    t.command({ type: 'openPanel', panel: null });
    t.command({ type: 'look', yaw: 0, pitch: -0.22 });
  });
  await page.waitForTimeout(2500);
}
const demolishFoundation = (page: any) =>
  page.evaluate(() => {
    const t = (window as any).__tf;
    const f = t.state.builds.filter((b: any) => b.id === 'foundation' && b.owner).pop();
    if (f) t.command({ type: 'buildDemolish', uid: f.uid });
    t.command({ type: 'openPanel', panel: null });
  });

test('W18: Classic keeps the wall standing; Hardcore drops it and its contents land as piles', async () => {
  test.setTimeout(150_000);
  const { page, browser } = await launch({ width: 956, height: 440 }, '?gpu=1&world=1');
  page.setDefaultTimeout(15_000);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'setFamily', on: false });
    t.state.parental.hardcoreUnlocked = false;
    document.getElementById('tutSkip')?.click();
  });
  await house(page);
  expect(await tf(page, 'tf.state.builds.filter((b) => b.owner).length')).toBe(2);
  await demolishFoundation(page);
  // S-7384c65: nothing falls, but the toast says the wall has no support and would fall in Hardcore
  await expect.poll(() => page.evaluate(() => /without support|без опоры/i.test(document.body.innerText)), { timeout: 8000 }).toBe(true);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-s7384c65-floating-toast-956x440.png' });
  await page.waitForTimeout(1900);
  expect(await tf(page, "tf.state.builds.some((b) => b.id === 'wall' && b.owner)"), 'Classic: nothing falls').toBe(true);
  await view(page);
  await page.screenshot({ path: 'docs/shots/world-w18-classic-wall-stays-956x440.png' });

  // a fresh house in Hardcore, a few metres on
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.state.parental.hardcoreUnlocked = true;
    t.state.player.position.x += 9;
    t.state.player.position.z += 3;
  });
  await house(page);
  await demolishFoundation(page);
  await page.waitForTimeout(2500);
  const r = await tf(page, "({ walls: tf.state.builds.filter((b) => b.id === 'wall' && b.owner).length, piles: (tf.state.drops || []).filter((d) => d.id.startsWith('cp')).map((d) => d.item).sort() })");
  console.log('W18 hardcore', JSON.stringify(r));
  // the settle in Hardcore also drops the Classic wall that was left without support: both walls' contents are on the ground
  expect(r.walls).toBe(0);
  expect(r.piles).toEqual(['axe', 'axe', 'rope', 'rope', 'stone', 'stone']);
  await view(page);
  await page.screenshot({ path: 'docs/shots/world-w18-hardcore-piles-956x440.png' });
  await browser.close();
});
