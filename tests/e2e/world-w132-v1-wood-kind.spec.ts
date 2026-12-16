import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W132 V1-WOOD-KIND: the giant at each named wood's heart (W131) is of the wood's own kind — Oak Wood's is the
 * broadleaf oak (CommonTree, drawn by LEAD's art pass as its oak), birch and pine woods grow their own. A/B from the
 * same camera on Oak Wood: `?woodkind=0` (W131: the nearest tree of any kind) and the default. 956x440 touch,
 * SwiftShader. Shots: docs/shots/world-w132-v1-wood-kind-before-956x440.png and docs/shots/world-w132-v1-wood-kind-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Heart = { id: string; x: number; z: number; scale: number; cleared: number; kind: string };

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

const KIND: Record<string, RegExp> = { 'Old Wood': /CommonTree/, 'Oak Wood': /CommonTree/, 'Hazel Copse': /CommonTree/, 'Birch Grove': /BirchTree/, 'Deer Grove': /BirchTree/, 'Fox Wood': /PineTree/, 'Owl Grove': /PineTree/, 'Mossy Wood': /PineTree/ };

test('W132: each named wood grows a giant of its own kind', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const after = await look(page, '', null);
  console.log('W132 hearts', JSON.stringify(after.hearts.map((h) => [h.id, h.kind, +h.scale.toFixed(2)])));
  expect(after.hearts.length).toBe(after.named.length);
  for (const h of after.hearts) expect(h.kind, h.id).toMatch(KIND[h.id.slice(5)]!);
  expect(after.hearts.some((h) => /CommonTree/.test(h.kind))).toBe(true); // the test seed has Oak Wood and Hazel Copse
  await page.screenshot({ path: 'docs/shots/world-w132-v1-wood-kind-956x440.png' });
  const before = await look(page, '&woodkind=0', after.at);
  expect(before.hearts.some((h) => /CommonTree/.test(h.kind))).toBe(false);
  await page.screenshot({ path: 'docs/shots/world-w132-v1-wood-kind-before-956x440.png' });
  await browser.close();
});
