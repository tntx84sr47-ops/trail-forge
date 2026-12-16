import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W143 V1-KIDS-PLAY: on the family (v1) world, while a wood visitor sits on the W140 log, their child (W142) gets up
 * and runs laps round the old giant. The clock is set to the parent's mid-sit. 956x440 touch, SwiftShader.
 * Shot: docs/shots/world-w143-v1-kids-play-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Pose = { id: string; x: number; z: number; yaw: number; clip: string; at: string | null; lift: number };
type Travel = { visitors?: number; kids?: number; kidsShown?: number; kidOf?: string[]; kidPoses?: Pose[]; poses: Pose[]; when(i: number, clip: string, at?: string): number | null };
type Glade = { at: { id: string; log: { x: number; z: number }; seat: { x: number; z: number }; seatYaw: number }[] };

test('W143: the child runs round the old giant while the parent sits on the log', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  await page.goto(APP + '?world=1&bgfast=1&jac=0&lang=en', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfTravel?: Travel }).__tfTravel?.kids ?? 0) > 0 && ((window as unknown as { __tfGlade?: { glades: number } }).__tfGlade?.glades ?? 0) > 0, null, { timeout: 120_000 });
  const vid = await page.evaluate(() => (window as unknown as { __tfTravel: Travel }).__tfTravel.kidOf![0]!);
  const g = (await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfGlade: Glade }).__tfGlade)) as Glade)).at.find((q) => q.id === vid.slice(3))!;
  // the parent's mid-sit, and then a little later: the child runs on, round the giant
  const r = await page.evaluate(async ({ id, seat, yaw }) => {
    const w = window as unknown as { __tf: TF; __tfTravel: Travel };
    const tf = w.__tf, tr = w.__tfTravel;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const i = tr.poses.findIndex((p) => p.id === id);
    const t = tr.when(i, 'sit', 'glade:')!;
    // the giant is ~4.3 m ahead of the seat: the camera off to the side of the seat→giant line, seeing both
    const fx = Math.sin(yaw), fz = Math.cos(yaw), nx = fz, nz = -fx;
    const mx = seat.x + fx * 2.2, mz = seat.z + fz * 2.2;
    const ex = mx - nx * 6.5 - fx * 1.5, ez = mz - nz * 6.5 - fz * 1.5;
    const p = tf.state.player.position;
    p.x = mx + nx * 16; p.z = mz + nz * 16; p.y = tf.heightAt(p.x, p.z) + 0.1; // behind the giant, out of view
    const kid = (s: number) => JSON.parse(JSON.stringify(tr.kidPoses!.find((k) => k.id === `wvk:${id.slice(3)}`)!)) as Pose & { s?: number };
    tf.state.simTime = t;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [mx, tf.heightAt(mx, mz) + 0.9, mz]);
    await new Promise((r) => setTimeout(r, 3500));
    const a = kid(0);
    tf.state.simTime = t + 1.0;
    await new Promise((r) => setTimeout(r, 400));
    const b = kid(1);
    const par = JSON.parse(JSON.stringify(tr.poses.find((q) => q.id === id)!)) as Pose;
    tf.state.simTime = t;
    await new Promise((r) => setTimeout(r, 1500));
    return { a, b, par, shown: tr.kidsShown };
  }, { id: vid, seat: g.seat, yaw: g.seatYaw });
  console.log('W143 play', JSON.stringify(r));
  expect(r.par.clip).toBe('sit');
  expect(r.a.clip).toBe('run');
  expect(r.shown).toBeGreaterThan(0);
  const moved = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z);
  expect(moved).toBeGreaterThan(1.5); // a run, not a stroll
  expect(moved).toBeLessThan(2.6);
  await page.screenshot({ path: 'docs/shots/world-w143-v1-kids-play-956x440.png' });
  await browser.close();
});
