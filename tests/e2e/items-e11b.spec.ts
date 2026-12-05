import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch, tap, centerOf } from './helpers/touch';
import { resolve } from 'node:path';

/**
 * ITEMS E11b in the real client, world v2: the work board's freight quote shows real road metres over the trail graph
 * (WORLD routeLength) instead of straight × 1.25. Chromium at 956x440 with touch; not a physical iPhone.
 */
test('E11b: freight quote in world v2 uses road metres', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const vs = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 500;
    const row = st.inventory.find((x: any) => x.id === 'wood' && x.uid === undefined);
    if (row) row.qty = 80;
    else st.inventory.push({ id: 'wood', qty: 80 });
    return { worldV: st.worldV, vs: st.villages.map((x: any) => ({ id: x.id, x: x.center.x, z: x.center.z })) };
  });
  expect(vs.worldV).toBe(2);
  await page.waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 });
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  await page.locator('#tf-board [data-bt="freight"]').click();
  await page.waitForTimeout(300);
  const dest = page.locator('#tf-board [data-fr="dest"]').first();
  if (await dest.count()) await dest.click();
  await page.waitForTimeout(300);
  const quote = (await page.locator('#tf-board [data-fr-quote]').textContent()) ?? '';
  console.log('E11b quote', quote);
  const m = Number(/(?:road|дорога)\s+(\d+)/.exec(quote)?.[1]);
  const a = vs.vs[0]!;
  // the same shared module the game uses, loaded through the dev server (Node cannot import the JSON without attributes)
  const roads: number[] = await page.evaluate(
    async ({ path, a, bs }) => {
      const mod = await import(/* @vite-ignore */ '/@fs' + path);
      return bs.map((b: { x: number; z: number }) => Math.round(mod.routeLength({ x: a.x, z: a.z }, { x: b.x, z: b.z })));
    },
    { path: resolve('shared/world/route-length.ts'), a, bs: vs.vs.slice(1) },
  );
  const straight = vs.vs.slice(1).map((b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 1.25));
  console.log('E11b roads', roads.join(','), 'straight×1.25', straight.join(','));
  expect(roads).toContain(m);
  await page.screenshot({ path: 'docs/shots/items-e11b-road-quote-956x440.png' });
  await browser.close();
});
