import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

/**
 * W17 (owner: "the hero, horses, Adam, NPCs sink into the hills"): v1 keeps its coarse ground grid (phone triangle budget)
 * and draws a ~320 m near patch with ~5 m cells around the camera. At the spot near camp where the Low grid missed the
 * exact ground most (-108, 88: 1.24 m), the drawn ground now follows the exact one, the patch moves with the player and
 * the patch costs one draw call and ~8k triangles. 956x440 touch, SwiftShader (?gpu=1), before (patch off) / after shots.
 */
async function skipStory(page: Page) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /skip all|пропустить всё/i.test(x.textContent ?? '') && (x as HTMLElement).offsetParent);
    (b as HTMLButtonElement | undefined)?.click();
  });
}
async function stand(page: Page, x: number, z: number, yaw: number) {
  await page.evaluate(({ x, z, yaw }) => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const s = tf.state;
    s.weather = 'clear';
    s.timeOfDay = 0.42;
    s.player.position.x = x;
    s.player.position.z = z;
    s.player.position.y = tf.heightAt(x, z) + 1;
    s.player.yaw = yaw;
    tf.command({ type: 'look', yaw, pitch: -0.12 });
  }, { x, z, yaw });
}
/** The old ground for comparison: patch hidden, hole closed, feet back on the coarse grid; then everything restored. */
async function beforeShot(page: Page, q: string) {
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: any }).__tf.scene.getObjectByName('terrain');
    const np = t.userData.nearPatch;
    np.mesh.visible = false;
    np.keepHole = np.hole.clone();
    np.hole.set(1e6, 1e6, -1e6, -1e6);
    np.keepAt = t.userData.groundAt;
    t.userData.groundAt = () => null;
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.resolve(`docs/shots/world-w17-v1-${q}-before-956x440.png`) });
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: any }).__tf.scene.getObjectByName('terrain');
    const np = t.userData.nearPatch;
    np.mesh.visible = true;
    np.hole.copy(np.keepHole);
    t.userData.groundAt = np.keepAt;
  });
}
const probe = (page: Page) =>
  page.evaluate(async () => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const grid = await import('/src/render/near-patch-grid.ts');
    const t = tf.scene.getObjectByName('terrain');
    const p = tf.state.player.position;
    const par = t.geometry.parameters;
    const exact = tf.heightAt(p.x, p.z);
    const near = t.userData.groundAt?.(p.x, p.z);
    const coarse = grid.coarseDrawn({ size: par.width, seg: par.widthSegments }, tf.heightAt, p.x, p.z);
    const lay = t.userData.nearPatch?.layout();
    return { exact, near, coarse, seg: par.widthSegments, lay, tris: tf.sceneInfo().triangles as number, hasPatch: !!t.getObjectByName('terrain-near') };
  });

test('W17 v1 near patch: drawn ground follows the exact ground at the worst Low spot, moves with the player, costs one draw', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=1');
  await page.evaluate(() => (window as unknown as { __tf: any }).__tf.command({ type: 'setQuality', q: 'low' }));
  await skipStory(page);
  await stand(page, -108, 88, 2.4);
  await page.waitForTimeout(4000);
  await skipStory(page);
  const a = await probe(page);
  console.log('W17 at (-108, 88)', JSON.stringify(a));
  expect(a.seg, 'coarse v1 Low grid unchanged (phone budget)').toBe(80);
  expect(a.hasPatch).toBe(true);
  expect(Math.abs(a.coarse - a.exact), 'the old Low grid missed here').toBeGreaterThan(0.8);
  expect(Math.abs(a.near - a.exact), 'the near patch follows the exact ground').toBeLessThan(0.3);
  // the patch's own cost: one draw, a few thousand triangles (this busy spot is over 200k with or without it)
  const cost = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const m = tf.scene.getObjectByName('terrain').userData.nearPatch.mesh;
    const on = tf.sceneInfo();
    m.visible = false;
    const off = tf.sceneInfo();
    m.visible = true;
    return { draws: on.drawCalls - off.drawCalls, tris: on.triangles - off.triangles };
  });
  console.log('W17 patch cost', JSON.stringify(cost));
  expect(cost.draws).toBeLessThanOrEqual(1);
  expect(cost.tris).toBeLessThanOrEqual(12_000);
  await page.screenshot({ path: path.resolve('docs/shots/world-w17-v1-low-after-956x440.png') });
  // before: the patch off and the hole closed = the old coarse ground
  await beforeShot(page, 'low');
  // walk 200 m away: the patch re-centres under the player
  await stand(page, 92, 88, 1.2);
  await page.waitForTimeout(3000);
  const b = await probe(page);
  console.log('W17 after moving', JSON.stringify(b.lay), b.near, b.exact);
  expect(b.lay.x0).not.toBe(a.lay.x0);
  expect(b.near, 'the player stands on the patch again').not.toBeNull();
  expect(Math.abs(b.near - b.exact)).toBeLessThan(0.3);
  // High: a finer coarse grid, the same patch idea
  await page.evaluate(() => (window as unknown as { __tf: any }).__tf.command({ type: 'setQuality', q: 'high' }));
  await stand(page, -108, 88, 2.4);
  await page.waitForTimeout(4000);
  const c = await probe(page);
  console.log('W17 high', c.seg, c.tris, c.near, c.exact);
  expect(c.hasPatch).toBe(true);
  expect(Math.abs(c.near - c.exact)).toBeLessThan(0.3);
  await page.screenshot({ path: path.resolve('docs/shots/world-w17-v1-high-after-956x440.png') });
  await beforeShot(page, 'high');
  await browser.close();
});
