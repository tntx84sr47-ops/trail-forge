/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W81 (S-88da906) in the real client: on the kid map (v1 child map and v2) a tap on a 🎯 straw target walks the
 * child to stand 4 m in front of it, on the village side (like the 🐴 stables). 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w81-straw-tap-walk-956x440.png (the v2 kid map with its 🎯 discs, before the tap).
 */
const side = Math.max(200, Math.min(440 - 28, 956 - 28));

async function tapStraw(q: string, shot?: string) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    return { straw: c.dataset.straw ?? '', r: [r.left, r.top, r.width], tap: c.dataset.tap ?? '' };
  });
  console.log('W81', q, JSON.stringify(d));
  const spots = d.straw.split(';').filter(Boolean).map((s) => s.split(',').map(Number) as [number, number]);
  expect(spots.length).toBeGreaterThan(0);
  if (shot) await page.screenshot({ path: shot });
  const k = d.r[2] / side;
  const [sx, sy] = spots[0]!;
  await tap(cdp, { x: d.r[0] + sx * k, y: d.r[1] + sy * k });
  await page.waitForFunction(() => !!document.getElementById('mapV2Canvas')!.dataset.strawTap, null, { timeout: 8000 });
  const after = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const tf = (window as any).__tf;
    const list = (window as any).__tfB1?.straw?.list ?? [];
    return { strawTap: c.dataset.strawTap, tap: c.dataset.tap ?? '', targets: list.map((t: any) => [Math.round(t.x), Math.round(t.z)]), wt: tf.state.walkTarget ?? null };
  });
  console.log('W81 tap', JSON.stringify(after));
  expect(after.tap).toBe(after.strawTap); // the walk goes to the stand spot
  const [tx, tz] = after.tap.split(',').map(Number);
  if (after.targets.length) {
    const dmin = Math.min(...after.targets.map(([x, z]: number[]) => Math.hypot(x! - tx!, z! - tz!)));
    expect(dmin).toBeGreaterThan(2.5); // in front of a target, not on it
    expect(dmin).toBeLessThan(5.5);
  }
  await browser.close();
}

test('kid map v2: tap a 🎯 → walk to stand in front of it', async () => {
  test.setTimeout(240_000);
  await tapStraw('?world=2', 'docs/shots/world-w81-straw-tap-walk-956x440.png');
});

test('v1 child map: tap a 🎯 → walk there too', async () => {
  test.setTimeout(240_000);
  await tapStraw('');
});
