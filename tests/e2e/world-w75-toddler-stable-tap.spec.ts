/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W75 in the real client:
 *  1) S-a98a8a2: tapping a toddler 🐴 on the map walks the hero to that stable's gate (the badge sits beside the stable);
 *  2) S-6afaf84: the v1 child map shows the same 🐴 at each stable (v1 has Meadow and Ridge), clear of every label.
 * QA: ?kid=toddler under webdriver = the toddler profile. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w75-toddler-stable-walk-956x440.png, docs/shots/world-w75-v1-toddler-stables-956x440.png.
 */
async function openMap(q: string) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    for (let i = 0; i < 5; i++) tf.tick(0.1); // the village stables are placed on the first ticks
  });
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const tf = (window as any).__tf;
    return {
      horses: c.dataset.stableHorses ?? '',
      stables: (tf.state.horseLife?.stables ?? []).map((s: any) => ({ id: s.villageId, x: s.x, z: s.z, yaw: s.yaw })),
      r: [r.left, r.top, r.width],
      tap: c.dataset.tap ?? '',
    };
  });
  return { browser, page, cdp, d };
}
const STABLE = { d: 6.5 }; // shared/world/stables.ts STABLE.d (importing it pulls JSON the e2e loader cannot read)
const gateOf = (s: { x: number; z: number; yaw: number }) => ({ x: s.x + Math.sin(s.yaw) * (STABLE.d / 2 + 1.2), z: s.z + Math.cos(s.yaw) * (STABLE.d / 2 + 1.2) });
const side = Math.max(200, Math.min(440 - 28, 956 - 28));

async function tapHorse(q: string, shot: string) {
  const { browser, page, cdp, d } = await openMap(q);
  console.log('W75', q, JSON.stringify(d));
  const at = d.horses.split(';').filter(Boolean);
  expect(d.stables.length).toBeGreaterThan(0);
  expect(at.map((e) => e.split(':')[0]).sort()).toEqual(d.stables.map((s) => s.id).sort());
  for (const e of at) expect(Number(e.split(':')[2])).toBe(0); // clear of every name, counter and village
  const [id, xy] = at[0]!.split(':');
  const [hx, hy] = xy!.split(',').map(Number);
  await page.screenshot({ path: shot }); // the map with the 🐴 badges (a walk tap closes the map)
  const k = d.r[2] / side;
  await tap(cdp, { x: d.r[0] + hx! * k, y: d.r[1] + hy! * k });
  await page.waitForFunction(() => !!document.getElementById('mapV2Canvas')!.dataset.stableTap, null, { timeout: 8000 });
  const after = await page.evaluate(() => ({ st: document.getElementById('mapV2Canvas')!.dataset.stableTap, tap: document.getElementById('mapV2Canvas')!.dataset.tap ?? '', wt: (window as any).__tf.state.walkTarget ?? null }));
  console.log('W75 tap', JSON.stringify(after));
  expect(after.st).toBe(id);
  const g = gateOf(d.stables.find((s) => s.id === id)!);
  const [tx, tz] = after.tap.split(',').map(Number);
  expect(Math.abs(tx! - g.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(tz! - g.z)).toBeLessThanOrEqual(1);
  await browser.close();
}

test('v2 toddler map: tap a 🐴 → the hero walks to that stable gate', async () => {
  test.setTimeout(240_000);
  await tapHorse('?world=2&kid=toddler', 'docs/shots/world-w75-toddler-stable-walk-956x440.png');
});

test('v1 toddler map: a 🐴 at each stable, tap walks to the gate', async () => {
  test.setTimeout(240_000);
  await tapHorse('?world=1&kid=toddler', 'docs/shots/world-w75-v1-toddler-stables-956x440.png');
});
