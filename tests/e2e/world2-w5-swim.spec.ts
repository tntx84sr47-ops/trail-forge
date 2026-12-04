import { test, expect, type Page } from '@playwright/test';
import { launch, touch } from './helpers/touch';

/**
 * T-36 W5 — swim across the lake of world v2 with a real finger on the stick (CDP touch). Extra fixed steps
 * (`__tf.tick(0.05)`) speed the clock up as in world2-a3-walk; steering comes from the finger. The swimmer starts on
 * the west shore and must reach the east shore, swimming on the way, with the head above water (no breath loss
 * needed: Family). Shots: docs/shots/world2-w5-swim-{mid,shore}.png.
 */
const VP = { width: 956, height: 440 };
const STICK = { x: 110, y: 330 };
const STICK_R = 52;
type TF = { state: any; tick: (dt: number) => void; cameraBasis: () => { right: [number, number, number]; forward: [number, number, number] } }; // eslint-disable-line @typescript-eslint/no-explicit-any

const st = (page: Page) =>
  page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const b = t.cameraBasis();
    const p = t.state.player;
    return { x: p.position.x as number, z: p.position.z as number, swim: !!p.swimming, right: b.right, forward: b.forward, lake: t.state.lake as { x: number; z: number } };
  });

test('world2-w5: swim across the lake by a real finger on the stick', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch(VP, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const s0 = await st(page);
  const R = 100; // the v2 lake radius is ~83 m of water + shore
  const from = { x: s0.lake.x - R, z: s0.lake.z };
  const to = { x: s0.lake.x + R, z: s0.lake.z };
  await page.evaluate(([x, z]) => {
    const t = (window as unknown as { __tf: TF }).__tf;
    t.state.player.position.x = x;
    t.state.player.position.z = z;
    for (let i = 0; i < 6; i++) t.tick(0.05);
  }, [from.x, from.z] as const);
  await page.waitForTimeout(5000); // camera catches up after the move
  let swam = 0;
  let midShot = false;
  await touch(cdp, 'touchStart', [{ ...STICK, id: 1 }]);
  for (let step = 0; step < 400; step++) {
    const s = await st(page);
    if (Math.hypot(s.x - to.x, s.z - to.z) < 6) break;
    if (s.swim) swam++;
    const dx = to.x - s.x;
    const dz = to.z - s.z;
    const l = Math.hypot(dx, dz) || 1;
    const fl = Math.hypot(s.forward[0], s.forward[2]) || 1;
    const rl = Math.hypot(s.right[0], s.right[2]) || 1;
    const up = (dx * s.forward[0] + dz * s.forward[2]) / (l * fl);
    const right = (dx * s.right[0] + dz * s.right[2]) / (l * rl);
    await touch(cdp, 'touchMove', [{ x: STICK.x + right * STICK_R, y: STICK.y - up * STICK_R, id: 1 }]);
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const t = (window as unknown as { __tf: TF }).__tf;
      for (let i = 0; i < 8; i++) t.tick(0.05);
    });
    if (!midShot && s.swim && Math.abs(s.x - s0.lake.x) < 25) {
      midShot = true;
      await page.screenshot({ path: 'docs/shots/world2-w5-swim-mid.png' });
    }
  }
  await touch(cdp, 'touchEnd', []);
  const end = await st(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world2-w5-swim-shore.png' });
  console.log(`swim: ${swam} samples swimming, end ${Math.hypot(end.x - to.x, end.z - to.z).toFixed(1)} m from the east shore point`);
  expect(swam).toBeGreaterThan(10);
  expect(midShot).toBe(true);
  expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(10);
  expect(end.swim).toBe(false);
  await browser.close();
});
