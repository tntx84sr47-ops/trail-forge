import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W106 V1-FOOTPATHS in the real client: on the family's v1 world the worn footpaths no longer run as six ruler-
 * straight lines; they meander from the camp to every village, down to the lake shore and between neighbouring villages
 * (window.__tfPaths), baked into the ground shader's distance field (no extra draw call). ?paths=0 = the old straight
 * segments. After rain, puddles also stand in their ruts. 956x440 touch, SwiftShader (not an iPhone).
 * Shot: docs/shots/world-w106-v1-footpaths-956x440.png (a path leaving the camp, after a shower).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PT = { stats: { paths: number; metres: number; texels: number; ms: number; list: { id: string; m: number; a: [number, number]; b: [number, number] }[] }; at(x: number, z: number): number; paths: { id: string; pts: { x: number; z: number }[] }[] };
type PD = { stats: { sites: number; shown: number; sample: { x: number; z: number }[] }; setWet(w: number): void };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + '?world=1&jac=0' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && !!(window as unknown as { __tfPaths?: PT }).__tfPaths && ((window as unknown as { __tfPuddles?: PD }).__tfPuddles?.stats.sites ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
}

/** Look from just outside the camp toward the nearest village, a few metres up (the same view with ?paths=0). */
async function frame(page: Page, wet: number): Promise<{ id: string; sites: number; shown: number }> {
  return page.evaluate(async (wetness) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pd = (window as unknown as { __tfPuddles: PD }).__tfPuddles;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.4; }, 100);
    pd.setWet(wetness);
    // the shot always aims the same way (?paths=0 too): from the camp toward the nearest village
    const v = [...tf.state.villages].map((u: { center: { x: number; z: number } }) => u.center).sort((a, b) => Math.hypot(a.x - tf.state.player.position.x, a.z - tf.state.player.position.z) - Math.hypot(b.x - tf.state.player.position.x, b.z - tf.state.player.position.z))[0]!;
    const cx = tf.state.player.position.x, cz = tf.state.player.position.z;
    const d = Math.hypot(v.x - cx, v.z - cz), ux = (v.x - cx) / d, uz = (v.z - cz) / d;
    const p = tf.state.player.position;
    p.x = cx - uz * 35; p.z = cz + ux * 35;
    await new Promise((res) => setTimeout(res, 2500));
    const sx = cx + ux * 9, sz = cz + uz * 9;
    tf.camAt([sx, tf.heightAt(sx, sz) + 7, sz], [cx + ux * 34, tf.heightAt(cx + ux * 34, cz + uz * 34), cz + uz * 34]);
    await new Promise((res) => setTimeout(res, 2500));
    return { id: 'camp→nearest village', sites: pd.stats.sites, shown: pd.stats.shown };
  }, wet);
}

test('v1 family world: meandering footpaths to the villages and the lake, baked into the ground', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, '');
  const r = await page.evaluate(() => {
    const pt = (window as unknown as { __tfPaths: PT }).__tfPaths;
    const tf = (window as unknown as { __tf: TF }).__tf;
    let on = 0, n = 0;
    for (const p of pt.paths) for (let i = 2; i < p.pts.length - 2; i += 4) { n++; if (pt.at(p.pts[i]!.x, p.pts[i]!.z) < 0.9) on++; }
    return { stats: { ...pt.stats, list: undefined }, ids: pt.stats.list.map((p) => p.id), villages: tf.state.villages.map((v: { id: string }) => v.id) as string[], onShare: on / Math.max(1, n) };
  });
  const s = await frame(page, 0.8);
  await page.screenshot({ path: 'docs/shots/world-w106-v1-footpaths-956x440.png' });
  console.log('W106', JSON.stringify({ ...r, shot: s }));
  expect(r.stats.paths).toBeGreaterThanOrEqual(r.villages.length + 1);
  for (const v of r.villages) expect(r.ids).toContain(`camp-${v}`);
  expect(r.ids).toContain('camp-lake');
  expect(r.ids.some((id) => id.startsWith('side-'))).toBe(true);
  expect(r.stats.metres).toBeGreaterThan(300);
  expect(r.onShare).toBeGreaterThan(0.99);
  expect(r.stats.ms).toBeLessThan(500);
  // off switch: the old straight segments, no field
  await open(page, '&paths=0');
  const off = await page.evaluate(() => (window as unknown as { __tfPaths: PT }).__tfPaths.stats.paths);
  expect(off).toBe(0);
  await frame(page, 0.8);
  await page.screenshot({ path: 'test-results/world-w106-paths-off.png' });
  await browser.close();
});
