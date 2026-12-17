import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-36: the quest goal's trail route (the big map's gold dashes, W4c) is drawn on the HUD minimap too,
 * so the family can follow it without opening the big map. It is planned once and kept while you follow it;
 * it is re-planned only when you leave it.
 */
test('MAP-REAL-36/37: the goal route on the minimap, the same line on the big map with metres by trail', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  const n = await page.waitForFunction(() => { const v = document.getElementById('minimap')?.dataset.goalWay ?? ''; return +(v || 0) >= 2 ? v : ''; }, null, { timeout: 60_000, polling: 250 }).then((h) => h.jsonValue() as Promise<string>);
  const gw = await page.evaluate(() => { const w = (window as any).__tfGoalWay; return { pts: w.pts.length, gx: w.gx, gz: w.gz }; });
  console.log('MAP-REAL-36 minimap goal way', n, JSON.stringify(gw));
  expect(gw.pts).toBeGreaterThan(2);
  const ro = await page.waitForFunction(() => document.getElementById('minimap')?.dataset.wayReadout || '', null, { timeout: 5_000, polling: 200 }).then((h) => h.jsonValue() as Promise<string>);
  console.log('MAP-REAL-39 readout', ro);
  expect(ro).toMatch(/^📜 (≈ \d+ min|< 1 min)$/); // MAP-REAL-39: adults read minutes
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-map-real-goal-minimap-956x440.png' });
  // walking along the way keeps it (no re-plan): step onto its 3rd point
  const kept = await page.evaluate(async () => {
    const w = (window as any).__tfGoalWay, s = (window as any).__tf.state;
    const before = w.pts;
    const q = w.pts[Math.min(2, w.pts.length - 1)];
    s.player.position.x = q.x; s.player.position.z = q.z;
    await new Promise((r) => setTimeout(r, 600));
    return w.pts === before;
  });
  expect(kept).toBe(true);
  // far off the way (60 m sideways): a new route from there
  const replanned = await page.evaluate(async () => {
    const w = (window as any).__tfGoalWay, s = (window as any).__tf.state;
    const before = w.pts;
    s.player.position.x += 60;
    for (let i = 0; i < 20 && w.pts === before; i++) await new Promise((r) => setTimeout(r, 200));
    return w.pts !== before && !!w.pts;
  });
  expect(replanned).toBe(true);
  // MAP-REAL-37: the big map draws the same planned line and its goal label says how far by trail
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden && !!document.getElementById('mapV2Canvas')!.dataset.goalLabel, null, { timeout: 15_000, polling: 200 });
  const same = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!.dataset;
    return { route: +(c.route ?? 0), pts: (window as any).__tfGoalWay.pts.length, label: c.goalLabel };
  });
  console.log('MAP-REAL-37 big map', JSON.stringify(same));
  expect(same.route).toBe(same.pts);
  expect(same.label).toMatch(/^\S+ Goal · \d+0 m · (≈ \d+ min|< 1 min) (🚶|🐴)$/); // MAP-REAL-38: adults get the travel time
  const box = await page.evaluate(() => { const c = document.getElementById('mapV2Canvas')!; return { b: JSON.parse(c.dataset.goalBox || '[]') as number[], w: parseFloat(c.style.width) || c.width }; });
  console.log('MAP-REAL-38 goal box', JSON.stringify(box));
  expect(box.b[0]!).toBeGreaterThanOrEqual(0); // the whole label is inside the map (no clipped 🚶)
  expect(box.b[2]!).toBeLessThanOrEqual(box.w);
  await page.screenshot({ path: 'docs/shots/world-map-real-goal-label-956x440.png' });
  await browser.close();
});
