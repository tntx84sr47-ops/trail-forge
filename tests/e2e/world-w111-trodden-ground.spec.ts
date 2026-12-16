import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W111 TRODDEN-GROUND in the real client: on the family's v1 world no grass blades, bushes, ferns, flowers or habitat
 * tufts stand on the W106 footpaths or on the family's W110 desire lines (window.__tfTrodden: the vertex hook on the plant
 * materials, troddenAt for the habitat placement). Same camera with ?trodden=0 for the A/B. 956x440 touch, SwiftShader (not
 * an iPhone). Shot: docs/shots/world-w111-trodden-ground-956x440.png (a footpath through the meadow).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TD = { stats: { materials: number; cpuAsks: number; cpuHidden: number }; at(x: number, z: number): number };
type PT = { paths: { id: string; pts: { x: number; z: number }[] }[] };

async function frame(page: Page, q: string, shot: string): Promise<{ mats: number; hidden: number; onPath: number; offPath: number }> {
  await page.goto(APP + '?world=1&jac=0' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPaths?: PT }).__tfPaths?.paths.length ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const td = (window as unknown as { __tfTrodden: TD }).__tfTrodden;
    const pt = (window as unknown as { __tfPaths: PT }).__tfPaths;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
    // the side path between two villages: open meadow, no camp clutter
    const path = pt.paths.find((p) => p.id.startsWith('side-'))!;
    const i = Math.floor(path.pts.length * 0.45);
    const a = path.pts[i]!, b = path.pts[i + 6]!;
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    // the hero walks there (the habitat tufts are planted round the hero), then walks on along it
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x; p.z = a.z;
    await new Promise((res) => setTimeout(res, 3500));
    const onPath = td.at(a.x, a.z), offPath = td.at(a.x + uz * 6, a.z - ux * 6);
    // the hero walks on 14 m along the path (no habitat rebuild under 24 m) and waits there; the camera looks along the path
    p.x = a.x + ux * 14; p.z = a.z + uz * 14;
    await new Promise((res) => setTimeout(res, 2000));
    const ex = a.x - ux * 6 + uz * 1.2, ez = a.z - uz * 6 - ux * 1.2;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.9, ez], [a.x + ux * 10, tf.heightAt(a.x + ux * 10, a.z + uz * 10), a.z + uz * 10]);
    await new Promise((res) => setTimeout(res, 1800));
    return { mats: td.stats.materials, hidden: td.stats.cpuHidden, onPath, offPath };
  });
  await page.screenshot({ path: shot });
  return r;
}

test('v1 family world: no plants on the footpaths and desire lines', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const on = await frame(page, '', 'docs/shots/world-w111-trodden-ground-956x440.png');
  console.log('W111', JSON.stringify(on));
  expect(on.mats).toBeGreaterThanOrEqual(4);
  expect(on.onPath).toBeGreaterThan(0.9);
  expect(on.offPath).toBe(0);
  expect(on.hidden).toBeGreaterThan(0);
  // a desire line the family wore: trodden too
  const wear = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const dl = (window as unknown as { __tfDesire: { walkN(ax: number, az: number, bx: number, bz: number, n: number): void } }).__tfDesire;
    const td = (window as unknown as { __tfTrodden: TD }).__tfTrodden;
    const c = tf.state.camp;
    const before = td.at(c.x + 30, c.z - 40);
    dl.walkN(c.x + 20, c.z - 40, c.x + 40, c.z - 40, 50);
    return { before, after: td.at(c.x + 30, c.z - 40) };
  });
  expect(wear.after).toBeGreaterThan(0.9);
  expect(wear.after).toBeGreaterThan(wear.before);
  // the A/B: the same view with the hook off
  const off = await frame(page, '&trodden=0', 'test-results/world-w111-trodden-off.png');
  expect(off.mats).toBe(0);
  expect(off.onPath).toBe(0);
  await browser.close();
});
