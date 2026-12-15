/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W102 CRUMBS-V2 in the real client: on a v2 world the hero walks out of camp along a
 * bent path toward a village; the child map then shows breadcrumbs along the way walked, from the camp edge to the
 * hero (canvas data-crumbs, shot on the 2× zoom), and back at camp the trail is gone. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w102-crumbs-v2-956x440.png.
 */
test('v2 map: breadcrumbs of the way walked since camp', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2500);
  const walk = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.story) st.story.card = null;
    st.player.mounted = false;
    const camp = st.camp;
    // a loop out of camp over open ground: north-west, west, then south (clear of the lake, the ferry chip and labels)
    const pts: { x: number; z: number }[] = [];
    const way = [camp, { x: camp.x - 120, z: camp.z - 220 }, { x: camp.x - 330, z: camp.z - 120 }, { x: camp.x - 300, z: camp.z + 120 }];
    for (let j = 1; j < way.length; j++) {
      const a = way[j - 1]!, b = way[j]!;
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5);
      for (let i = 1; i <= n; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
    }
    const p = st.player.position;
    p.x = camp.x; p.z = camp.z;
    for (const q of pts) {
      p.x = q.x; p.z = q.z; p.y = tf.heightAt ? tf.heightAt(q.x, q.z) + 0.3 : p.y;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      await new Promise((r) => setTimeout(r, 260));
    }
    return { n: pts.length, len: Math.round(pts.length * 5) };
  });
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  // the 2× zoom (centred on you): the v2 map is ~0.2 px/m whole, the crumbs read best zoomed
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
  await page.waitForTimeout(1500);
  const crumbs = await page.evaluate(() => Number(document.getElementById('mapV2Canvas')!.dataset.crumbs ?? '0'));
  await page.screenshot({ path: 'docs/shots/world-w102-crumbs-v2-956x440.png' });
  const dbg = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.crumbPts);
  console.log('W102 crumb px (first;last)', JSON.stringify(dbg));
  console.log('W102', JSON.stringify({ walk, crumbs }));
  // a crumb every 6 m of the walk outside the 14 m camp ring (sampled at 0.5 s: a few may be skipped)
  expect(crumbs).toBeGreaterThan(4); // thinned to 5 px apart at the v2 scale
  // back at camp: the trail is cleared
  await page.evaluate(() => { const st = (window as any).__tf.state; st.player.position.x = st.camp.x + 2; st.player.position.z = st.camp.z; });
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.crumbs === '0', null, { timeout: 10_000 });
  await browser.close();
});
