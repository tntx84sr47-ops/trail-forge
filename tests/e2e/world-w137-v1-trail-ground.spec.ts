import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W137 V1-TRAIL-GROUND: on the family (v1) world the grass blades, flowers and ferns keep off the W134 wood
 * trails as they keep off the footpaths (W111). A/B on the Oak Wood trail, a low camera looking down it: `?trailground=0`
 * (before) and the default. 956x440 touch, SwiftShader. Shots: docs/shots/world-w137-v1-trail-ground-before-956x440.png
 * and docs/shots/world-w137-v1-trail-ground-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Trails = { trails: number; list: { id: string; a: [number, number]; b: [number, number] }[] };
type Ground = { tiles: number; aw: number; ah: number; bytes: number; ms: number; dropped: number };
type Pt = { x: number; z: number };

async function open(page: Page, q: string): Promise<{ trails: Trails; ground: Ground }> {
  await page.goto(APP + `?world=1&bgfast=1&jac=0&lang=en${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfWoodTrails?: Trails }).__tfWoodTrails?.trails ?? 0) > 0, null, { timeout: 120_000 });
  return page.evaluate(() => {
    const w = window as unknown as { __tfWoodTrails: Trails; __tfTrailGround: Ground };
    return { trails: JSON.parse(JSON.stringify(w.__tfWoodTrails)) as Trails, ground: JSON.parse(JSON.stringify(w.__tfTrailGround)) as Ground };
  });
}

/** Find where the trail really heads from its start (the field is smallest along it), stand on it there, look down it. */
async function heading(page: Page, a: Pt): Promise<Pt> {
  return page.evaluate(([ax, az]) => {
    const g = (window as unknown as { __tfTrailGround: { at(x: number, z: number): number } }).__tfTrailGround;
    let best = { x: 1, z: 0 }, bs = Infinity;
    for (let k = 0; k < 72; k++) {
      const t = (k / 72) * Math.PI * 2, d = { x: Math.cos(t), z: Math.sin(t) };
      let s = 0;
      for (const m of [4, 6, 8, 10]) s += g.at(ax + d.x * m, az + d.z * m);
      if (s < bs) { bs = s; best = d; }
    }
    return best;
  }, [a.x, a.z]);
}

async function lookAlong(page: Page, a: Pt, d: Pt): Promise<void> {
  await page.evaluate(async ([ax, az, ux, uz]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    // the grass blades grow round the hero (as W111): the hero walks onto the trail first, then on along it
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    p.x = ax + ux * 8; p.z = az + uz * 8; p.y = tf.heightAt(p.x, p.z) + 0.1;
    await new Promise((r) => setTimeout(r, 3500));
    p.x = ax + ux * 22; p.z = az + uz * 22; p.y = tf.heightAt(p.x, p.z) + 0.1;
    await new Promise((r) => setTimeout(r, 1500));
    const ex = ax + ux * 1 + uz * 0.9, ez = az + uz * 1 - ux * 0.9;
    const tx = ax + ux * 11, tz = az + uz * 11;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [tx, tf.heightAt(tx, tz), tz]);
    await new Promise((r) => setTimeout(r, 3000));
  }, [a.x, a.z, d.x, d.z]);
}

test('W137: plants keep off the wood trails', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await open(page, '');
  console.log('W137 ground', JSON.stringify(on.ground));
  expect(on.ground.tiles).toBeGreaterThan(0);
  expect(on.ground.dropped).toBe(0);
  expect(on.ground.bytes).toBeLessThan(400_000);
  const oak = on.trails.list.find((t) => t.id === 'trail-wood:Oak Wood') ?? on.trails.list[0]!;
  const a = { x: oak.a[0], z: oak.a[1] };
  const d = await heading(page, a);
  // the CPU answer: at every trail's start trodden; 3 m to the side of the first, not
  const asks = await page.evaluate(() => {
    const w = window as unknown as { __tfTrailGround: { at(x: number, z: number): number }; __tfWoodTrails: Trails };
    return w.__tfWoodTrails.list.map((t) => {
      const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], L = Math.hypot(dx, dz) || 1;
      return { on: w.__tfTrailGround.at(t.a[0], t.a[1]), side: w.__tfTrailGround.at(t.a[0] - (dz / L) * 3, t.a[1] + (dx / L) * 3) };
    });
  });
  console.log('W137 asks', JSON.stringify(asks));
  for (const q of asks) expect(q.on).toBeLessThan(0.55);
  // beside the nearest wood's trail (it leaves a footpath; a later trail may start on another trail, so beside it is trodden)
  expect(asks[0]!.side).toBeGreaterThan(1.15);
  await lookAlong(page, a, d);
  await page.screenshot({ path: 'docs/shots/world-w137-v1-trail-ground-956x440.png' });
  const off = await open(page, '&trailground=0');
  expect(off.ground.tiles).toBe(0);
  await lookAlong(page, a, d);
  await page.screenshot({ path: 'docs/shots/world-w137-v1-trail-ground-before-956x440.png' });
  await browser.close();
});
