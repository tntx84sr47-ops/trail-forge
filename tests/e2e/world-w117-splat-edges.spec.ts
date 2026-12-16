import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W117 SPLAT-EDGES in the real client: the ground's grass / bare earth / sand patches meet in ragged natural edges,
 * not the terrain grid's staircase. Views from a hill over the family (v1) world near camp, and the same over the v2
 * world (the fragment warp is shared). `?splatwarp=0` is not a switch: the before view is the W116 shot of the same frame.
 * 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w117-splat-edges-956x440.png (v1, from a hill).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BP = { x: number; z: number; w: number; s: number };
type BK = { stats: { brooks: number }; brooks: { pts: BP[] }[] };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + q + '&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

test('the ground patches meet in ragged natural edges (v1 and v2)', async () => {
  test.setTimeout(280_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|glsl|program/i.test(m.text())) errors.push(m.text()); });
  await open(page, '?world=1');
  await page.waitForFunction(() => ((window as unknown as { __tfBrook?: BK }).__tfBrook?.stats.brooks ?? 0) > 0, null, { timeout: 60_000 });
  // the W116 high frame: over the brook at metre 50, 38 m up
  await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const b = (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!;
    const i = Math.max(0, Math.min(b.pts.length - 12, b.pts.findIndex((p) => p.s >= 50)));
    const a = b.pts[i]!, c = b.pts[Math.min(b.pts.length - 1, i + 10)]!;
    const L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    const st = tf.state;
    st.player.mounted = false;
    st.player.position.x = a.x - ux * 20 + uz * 9; st.player.position.z = a.z - uz * 20 - ux * 9;
    await new Promise((res) => setTimeout(res, 2500));
    const ex = a.x - ux * 30 + uz * 18, ez = a.z - uz * 30 - ux * 18;
    const tx = a.x + ux * 30, tz = a.z + uz * 30;
    tf.camAt([ex, tf.heightAt(ex, ez) + 38, ez], [tx, tf.heightAt(tx, tz) - 0.2, tz]);
    await new Promise((res) => setTimeout(res, 2500));
  });
  await page.screenshot({ path: 'docs/shots/world-w117-splat-edges-956x440.png' });
  // a low look across a patch border near camp
  await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const cx = st.camp.x, cz = st.camp.z;
    tf.camAt([cx + 30, tf.heightAt(cx + 30, cz + 30) + 12, cz + 30], [cx - 20, tf.heightAt(cx - 20, cz - 20), cz - 20]);
    await new Promise((res) => setTimeout(res, 2000));
  });
  await page.screenshot({ path: 'test-results/world-w117-v1-camp.png' });
  await open(page, '?world=2');
  await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position;
    tf.camAt([p.x + 25, tf.heightAt(p.x + 25, p.z + 25) + 30, p.z + 25], [p.x - 30, tf.heightAt(p.x - 30, p.z - 30), p.z - 30]);
    await new Promise((res) => setTimeout(res, 2500));
  });
  await page.screenshot({ path: 'test-results/world-w117-v2.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
