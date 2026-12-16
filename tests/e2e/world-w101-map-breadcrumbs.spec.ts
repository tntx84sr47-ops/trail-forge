/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W101 MAP-BREADCRUMBS (S-2b31e8d) in the real client: on a v1 family world the hero walks out of camp along a
 * bent path toward a village; the child map then shows breadcrumbs along the way walked, from the camp edge to the
 * hero (canvas data-crumbs), and back at camp the trail is gone. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w101-map-breadcrumbs-956x440.png.
 */
test('v1 child map: breadcrumbs of the way walked since camp', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1');
  await page.waitForTimeout(2500);
  const walk = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.story) st.story.card = null;
    st.player.mounted = false;
    const camp = st.camp;
    const v = st.villages[0].center;
    // a bent path: out of camp sideways, then on to the village
    const bend = { x: camp.x + (v.x - camp.x) * 0.5 + (v.z - camp.z) * 0.35, z: camp.z + (v.z - camp.z) * 0.5 - (v.x - camp.x) * 0.35 };
    const pts: { x: number; z: number }[] = [];
    const leg = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2.5);
      for (let i = 1; i <= n; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
    };
    leg(camp, bend);
    leg(bend, { x: v.x - (v.x - bend.x) * 0.15, z: v.z - (v.z - bend.z) * 0.15 });
    const p = st.player.position;
    p.x = camp.x; p.z = camp.z;
    for (const q of pts) {
      p.x = q.x; p.z = q.z; p.y = tf.heightAt ? tf.heightAt(q.x, q.z) + 0.3 : p.y;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      await new Promise((r) => setTimeout(r, 260));
    }
    return { n: pts.length, len: Math.round(pts.length * 2.5) };
  });
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  const { crumbs, all } = await page.evaluate(() => { const d = document.getElementById('mapV2Canvas')!.dataset; return { crumbs: Number(d.crumbs ?? '0'), all: Number(d.crumbsAll ?? '0') }; });
  await page.screenshot({ path: 'docs/shots/world-w101-map-breadcrumbs-956x440.png' });
  console.log('W101', JSON.stringify({ walk, crumbs, all }));
  // a crumb recorded every 6 m of the walk outside the 14 m camp ring (sampled at 0.5 s: a few may be skipped)
  expect(all).toBeGreaterThan((walk.len - 14) / 6 * 0.6);
  // W130: the dots drawn are spaced on screen (fewer on a wider map, W118 frames the brook), but the trail shows
  expect(crumbs).toBeGreaterThan(4);
  expect(crumbs).toBeLessThanOrEqual(all);
  // back at camp: the trail is cleared
  await page.evaluate(() => { const st = (window as any).__tf.state; st.player.position.x = st.camp.x + 2; st.player.position.z = st.camp.z; });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.crumbs === '0', null, { timeout: 10_000 });
  await browser.close();
});
