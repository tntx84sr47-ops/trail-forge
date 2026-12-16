import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W138 V1-WOOD-VISITORS: on the family (v1) world now and then a villager walks out along a wood trail (W134) to
 * the wood's old giant (W131), stands under it a while looking at it, and walks home. The world clock is set to the
 * Oak Wood visitor's stay under the giant, then to their walk in along the trail. 956x440 touch, SwiftShader. Shots:
 * docs/shots/world-w138-v1-wood-visitors-giant-956x440.png and docs/shots/world-w138-v1-wood-visitors-walk-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Pose = { id: string; x: number; z: number; yaw: number; clip: string; at: string | null };
type Travel = { plans: number; visitors?: number; visitorsOut?: number; visitorsShown?: number; poses: Pose[]; when(i: number, clip: string, at?: string): number | null };

/** Set the clock, then frame the visitor from the side (the hero behind the camera, close enough for the figure). */
async function shoot(page: Page, id: string, t: number, side: number): Promise<Pose> {
  return page.evaluate(async ({ id, t, side }) => {
    const w = window as unknown as { __tf: TF; __tfTravel: Travel };
    const tf = w.__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    tf.state.simTime = t;
    await new Promise((r) => setTimeout(r, 600));
    const v = w.__tfTravel.poses.find((p) => p.id === id)!;
    // square to the way they face, `side` metres off, a little ahead
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), nx = fz, nz = -fx;
    const ex = v.x + nx * side + fx * 2.5, ez = v.z + nz * side + fz * 2.5;
    const p = tf.state.player.position;
    p.x = ex + nx * 12; p.z = ez + nz * 12; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.state.simTime = t;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [v.x + fx * 1.5, tf.heightAt(v.x, v.z) + 1.6, v.z + fz * 1.5]);
    await new Promise((r) => setTimeout(r, 3500));
    return JSON.parse(JSON.stringify(w.__tfTravel.poses.find((q) => q.id === id)!)) as Pose;
  }, { id, t, side });
}

test('W138: a villager walks out to the old giant and stands under it', async () => {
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
  await page.waitForFunction(() => ((window as unknown as { __tfTravel?: Travel }).__tfTravel?.visitors ?? 0) > 0, null, { timeout: 120_000 });
  const info = await page.evaluate(() => {
    const tr = (window as unknown as { __tfTravel: Travel }).__tfTravel;
    const trails = (window as unknown as { __tfWoodTrails: { trails: number } }).__tfWoodTrails.trails;
    const first = tr.plans - (tr.visitors ?? 0);
    const ids = tr.poses.slice(first).map((p) => p.id);
    const k = Math.max(0, ids.findIndex((id) => id === 'wv:wood:Oak Wood'));
    return { plans: tr.plans, visitors: tr.visitors ?? 0, trails, ids, i: first + k, id: ids[k]!, linger: tr.when(first + k, 'idle', 'giant:') };
  });
  console.log('W138', JSON.stringify(info));
  expect(info.visitors).toBe(Math.min(info.trails, 4));
  expect(info.linger).not.toBeNull();
  const g = await shoot(page, info.id, info.linger!, 5.5);
  console.log('W138 giant', JSON.stringify(g));
  expect(g.clip).toBe('idle');
  expect(g.at).toMatch(/^giant:/);
  const shown = await page.evaluate(() => (window as unknown as { __tfTravel: Travel }).__tfTravel.visitorsShown ?? 0);
  expect(shown).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-w138-v1-wood-visitors-giant-956x440.png' });
  // 40 s before the stay: walking in along the trail
  const wpose = await shoot(page, info.id, info.linger! - 22.5 - 40, 4.5);
  console.log('W138 walk', JSON.stringify(wpose));
  expect(wpose.clip).toBe('walk');
  await page.screenshot({ path: 'docs/shots/world-w138-v1-wood-visitors-walk-956x440.png' });
  await browser.close();
});
