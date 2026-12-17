import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W142 V1-WOOD-FAMILIES: on the family (v1) world some of the W138 wood visitors bring a child, who stands beside
 * the parent under the old giant and sits next to them on the W140 log. The clock is set to that visitor's stand, then
 * its sit. 956x440 touch, SwiftShader. Shots: docs/shots/world-w142-v1-wood-families-{stand,sit}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Pose = { id: string; x: number; z: number; yaw: number; clip: string; at: string | null; lift: number };
type Travel = { visitors?: number; kids?: number; kidsShown?: number; kidOf?: string[]; kidPoses?: Pose[]; poses: Pose[]; when(i: number, clip: string, at?: string): number | null };
type Glade = { at: { id: string; log: { x: number; z: number }; seat: { x: number; z: number }; seatYaw: number }[] };

const travel = (page: Page) => page.evaluate(() => { const t = (window as unknown as { __tfTravel: Travel }).__tfTravel; return JSON.parse(JSON.stringify({ ...t, when: undefined })) as Travel; });

test('W142: a visitor brings a child to the old giant; they stand and sit together', async () => {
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
  await page.waitForFunction(() => ((window as unknown as { __tfTravel?: Travel }).__tfTravel?.visitors ?? 0) > 0 && (window as unknown as { __tfTravel: Travel }).__tfTravel.kidOf !== undefined, null, { timeout: 120_000 });
  const tr = await travel(page);
  console.log('W142 families', JSON.stringify({ visitors: tr.visitors, kids: tr.kids, kidOf: tr.kidOf }));
  expect(tr.kids).toBeGreaterThan(0);
  expect(tr.kids).toBeLessThanOrEqual(tr.visitors!);
  const vid = tr.kidOf![0]!, wood = vid.slice(3);
  const g = (await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfGlade: Glade }).__tfGlade)) as Glade)).at.find((q) => q.id === wood)!;
  const times = await page.evaluate((id) => {
    const t = (window as unknown as { __tfTravel: Travel }).__tfTravel;
    const i = t.poses.findIndex((p) => p.id === id);
    const mid = t.when(i, 'sit', 'glade:');
    return { stand: t.when(i, 'idle', 'giant:'), sit: mid === null ? null : mid - 17.5 + 1.3 + 3 }; // early in the 35 s sit (W143: later the child runs round the giant)
  }, vid);
  expect(times.stand).not.toBeNull();
  expect(times.sit).not.toBeNull();
  // the camera in front of the pair (between them and the giant, off to one side), looking back at them
  const shoot = async (t: number, focus: { x: number; z: number }, yaw: number, shot: string) => {
    const r = await page.evaluate(async ({ t, f, yaw, id }) => {
      const w = window as unknown as { __tf: TF; __tfTravel: Travel };
      const tf = w.__tf;
      document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
      const plate = document.getElementById('tf-hero-plate');
      if (plate) plate.style.visibility = 'hidden';
      const fx = Math.sin(yaw), fz = Math.cos(yaw), nx = fz, nz = -fx;
      const ex = f.x + fx * 4.0 + nx * 1.6, ez = f.z + fz * 4.0 + nz * 1.6;
      const p = tf.state.player.position;
      p.x = f.x - fx * 14; p.z = f.z - fz * 14; p.y = tf.heightAt(p.x, p.z) + 0.1; // behind them, out of view
      tf.state.simTime = t;
      tf.camAt([ex, tf.heightAt(ex, ez) + 1.45, ez], [f.x + nx * 0.3, tf.heightAt(f.x, f.z) + 0.6, f.z + nz * 0.3]);
      await new Promise((r) => setTimeout(r, 3500));
      const kid = w.__tfTravel.kidPoses!.find((k) => k.id === `wvk:${id.slice(3)}`)!;
      const par = w.__tfTravel.poses.find((k) => k.id === id)!;
      return JSON.parse(JSON.stringify({ kid, par, shown: w.__tfTravel.kidsShown }));
    }, { t, f: focus, yaw, id: vid });
    console.log('W142', shot, JSON.stringify(r));
    await page.screenshot({ path: `docs/shots/world-w142-v1-wood-families-${shot}-956x440.png` });
    return r as { kid: Pose; par: Pose; shown: number };
  };
  const st = await page.evaluate(({ id, t }) => { const tr = (window as unknown as { __tfTravel: Travel }).__tfTravel; (window as unknown as { __tf: TF }).__tf.state.simTime = t; return new Promise<Pose>((res) => setTimeout(() => res(JSON.parse(JSON.stringify(tr.poses.find((p) => p.id === id)!))), 300)); }, { id: vid, t: times.stand! });
  const a = await shoot(times.stand!, st, st.yaw, 'stand');
  expect(a.par.clip).toBe('idle');
  expect(a.kid.clip).toBe('idle');
  expect(a.shown).toBeGreaterThan(0);
  expect(Math.hypot(a.kid.x - a.par.x, a.kid.z - a.par.z)).toBeGreaterThan(0.7);
  expect(Math.hypot(a.kid.x - a.par.x, a.kid.z - a.par.z)).toBeLessThan(0.9);
  const b = await shoot(times.sit!, g.seat, g.seatYaw, 'sit');
  expect(b.par.clip).toBe('sit');
  expect(b.kid.clip).toBe('sit');
  expect(b.kid.lift).toBeGreaterThan(0);
  expect(Math.hypot(b.kid.x - g.seat.x, b.kid.z - g.seat.z)).toBeGreaterThan(0.5);
  await browser.close();
});
