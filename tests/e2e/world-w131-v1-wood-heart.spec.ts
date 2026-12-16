import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W131 V1-WOOD-HEART: on the family (v1) world each named wood (W126) has a giant at its heart — the tree nearest
 * its densest cell grows 1.8× with a small clearing round it. A/B from the same camera: `?woodheart=0` (before) and
 * the default. 956x440 touch, SwiftShader. Shots: docs/shots/world-w131-v1-wood-heart-before-956x440.png and
 * docs/shots/world-w131-v1-wood-heart-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Heart = { id: string; x: number; z: number; scale: number; cleared: number };

async function look(page: Page, q: string, at: { x: number; z: number } | null): Promise<{ hearts: Heart[]; named: string[]; at: { x: number; z: number } }> {
  await page.goto(APP + `?world=1&bgfast=1&jac=0&lang=en${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: { colliders(): number } }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  const r = await page.evaluate(() => {
    const W = (window as unknown as { __tfV1Woodland: { hearts(): Heart[]; named(st: unknown): { id: string; x: number; z: number }[] } }).__tfV1Woodland;
    const st = (window as unknown as { __tf: TF }).__tf.state;
    return { hearts: W.hearts(), named: W.named(st).map((w) => w.id), oak: W.named(st)[0]! };
  });
  const h = at ?? r.hearts.find((x) => x.id === 'wood:Oak Wood') ?? r.hearts[0] ?? r.oak;
  // from the camp's side, 26 m out at eye height, looking a little up at the wood's heart (as the W124 shots)
  await page.evaluate(async ([x, z]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate'); // the hero's name plate would sit on the crown in the shot
    if (plate) plate.style.visibility = 'hidden';
    const ang = Math.atan2(tf.state.camp.x - x, tf.state.camp.z - z);
    const ex = x + Math.sin(ang) * 26, ez = z + Math.cos(ang) * 26;
    const p = tf.state.player.position;
    p.x = ex + Math.sin(ang) * 15; p.z = ez + Math.cos(ang) * 15; p.y = tf.heightAt(p.x, p.z) + 0.1; // the companion follows the player: both behind the camera
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.2, ez], [x, tf.heightAt(x, z) + 8, z]);
    await new Promise((r) => setTimeout(r, 3500));
  }, [h.x, h.z]);
  return { hearts: r.hearts, named: r.named, at: { x: h.x, z: h.z } };
}

test('W131: a giant tree at the heart of each named wood', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const after = await look(page, '', null);
  console.log('W131 hearts', JSON.stringify(after));
  expect(after.hearts.length).toBe(after.named.length);
  expect(after.named.length).toBeGreaterThan(0);
  for (const h of after.hearts) expect(h.scale).toBeGreaterThan(1.5);
  await page.screenshot({ path: 'docs/shots/world-w131-v1-wood-heart-956x440.png' });
  const before = await look(page, '&woodheart=0', after.at);
  expect(before.hearts.length).toBe(0);
  await page.screenshot({ path: 'docs/shots/world-w131-v1-wood-heart-before-956x440.png' });
  await browser.close();
});
