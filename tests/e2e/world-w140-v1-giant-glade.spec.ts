import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W140 V1-GIANT-GLADE: on the family (v1) world each old giant stands in a small glade: a fallen-log bench beside
 * the trail's end facing the giant, wildflowers round its foot; the W138 visitor sits on the log a while. The clock is set
 * to the Oak Wood visitor's sit. 956x440 touch, SwiftShader. Shot: docs/shots/world-w140-v1-giant-glade-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Pose = { id: string; x: number; z: number; yaw: number; clip: string; at: string | null };
type Travel = { plans: number; visitors?: number; visitorsShown?: number; poses: Pose[]; when(i: number, clip: string, at?: string): number | null };
type Glade = { glades: number; logs: number; flowers: number; verts: number; at: { id: string; log: { x: number; z: number }; seat: { x: number; z: number }; seatYaw: number }[] };

const glade = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfGlade: Glade }).__tfGlade)) as Glade);

test('W140: a log bench and flowers at the old giant; the visitor sits there', async () => {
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
  await page.waitForFunction(() => ((window as unknown as { __tfGlade?: Glade }).__tfGlade?.glades ?? 0) > 0 && ((window as unknown as { __tfTravel?: Travel }).__tfTravel?.visitors ?? 0) > 0, null, { timeout: 120_000 });
  const g = await glade(page);
  const trails = await page.evaluate(() => (window as unknown as { __tfWoodTrails: { trails: number } }).__tfWoodTrails.trails);
  console.log('W140 glade', JSON.stringify({ glades: g.glades, logs: g.logs, flowers: g.flowers, verts: g.verts }), 'trails', trails);
  expect(g.glades).toBe(trails);
  expect(g.logs).toBe(g.glades);
  expect(g.flowers).toBeGreaterThan(g.glades * 6);
  const oak = g.at.find((q) => q.id === 'wood:Oak Wood') ?? g.at[0]!;
  const info = await page.evaluate((id) => {
    const tr = (window as unknown as { __tfTravel: Travel }).__tfTravel;
    const i = tr.poses.findIndex((p) => p.id === `wv:${id}`);
    return { i, sit: tr.when(i, 'sit', 'glade:') };
  }, oak.id);
  expect(info.i).toBeGreaterThanOrEqual(0);
  expect(info.sit).not.toBeNull();
  // the visitor sitting on the log; the camera in front of them (between the log and the giant, off to one side), looking back at the log
  const pose = await page.evaluate(async ({ seat, yaw, t, id }) => {
    const w = window as unknown as { __tf: TF; __tfTravel: Travel };
    const tf = w.__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const fx = Math.sin(yaw), fz = Math.cos(yaw), nx = fz, nz = -fx;
    const ex = seat.x + fx * 4.2 + nx * 2.2, ez = seat.z + fz * 4.2 + nz * 2.2;
    const p = tf.state.player.position;
    p.x = seat.x - fx * 14; p.z = seat.z - fz * 14; p.y = tf.heightAt(p.x, p.z) + 0.1; // behind the log, out of view
    tf.state.simTime = t;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.5, ez], [seat.x - nx * 0.4, tf.heightAt(seat.x, seat.z) + 0.55, seat.z - nz * 0.4]);
    await new Promise((r) => setTimeout(r, 3500));
    return JSON.parse(JSON.stringify(w.__tfTravel.poses.find((q) => q.id === `wv:${id}`)!)) as Pose;
  }, { seat: oak.seat, yaw: oak.seatYaw, t: info.sit!, id: oak.id });
  console.log('W140 sit', JSON.stringify(pose));
  expect(pose.clip).toBe('sit');
  expect(Math.hypot(pose.x - oak.seat.x, pose.z - oak.seat.z)).toBeLessThan(0.01);
  await page.screenshot({ path: 'docs/shots/world-w140-v1-giant-glade-956x440.png' });
  await browser.close();
});
