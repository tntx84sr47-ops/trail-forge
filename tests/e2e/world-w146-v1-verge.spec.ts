import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W146 V1-VERGE: on the family (v1) world the grass just past a footpath's trodden strip grows taller and goes to
 * seed (straw-gold tips), and tussocks of tall seeding grass line it, as a real path verge does; on the path itself it
 * stays trodden flat (W111). A/B against
 * ?verge=0 from the same spot. 956x440 touch, SwiftShader. Shots: docs/shots/world-w146-v1-verge{,-off}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type VQ = { spots: number; shown: number; fills: number; ms: number };
type TD = { stats: { materials: number; verge: number }; at(x: number, z: number): number; vergeAt(x: number, z: number): number };
type PT = { paths: { id: string; pts: { x: number; z: number }[] }[] };

async function frame(page: Page, q: string, shot: string) {
  await page.goto(APP + '?world=1&jac=0&bgfast=1' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPaths?: PT }).__tfPaths?.paths.length ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const td = (window as unknown as { __tfTrodden: TD }).__tfTrodden;
    const pt = (window as unknown as { __tfPaths: PT }).__tfPaths;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.4; }, 100);
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    // the side path between two villages: open meadow
    const path = pt.paths.find((p) => p.id.startsWith('side-'))!;
    const i = Math.floor(path.pts.length * 0.45);
    const a = path.pts[i]!, b = path.pts[i + 6]!;
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x; p.z = a.z; // the grass grows round the hero: the hero stands on the path, just ahead of the camera
    await new Promise((res) => setTimeout(res, 3500));
    // across the path: trodden in the middle, the verge just past it, plain meadow further out
    const across: number[] = [];
    for (let s = 0; s <= 4.0001; s += 0.1) across.push(+td.vergeAt(a.x + uz * s, a.z - ux * s).toFixed(3));
    // the hero walks on up the path (the verge is drawn round the hero); the camera on the path, looking along it
    p.x = a.x + ux * 22; p.z = a.z + uz * 22;
    await new Promise((res) => setTimeout(res, 1500));
    const ex = a.x - ux * 2 + uz * 0.3, ez = a.z - uz * 2 - ux * 0.3;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.35, ez], [a.x + ux * 9, tf.heightAt(a.x + ux * 9, a.z + uz * 9) + 0.2, a.z + uz * 9]);
    await new Promise((res) => setTimeout(res, 2500));
    const vq = (window as unknown as { __tfVerge?: VQ }).__tfVerge;
    return { mats: td.stats.materials, verge: td.stats.verge, mid: td.vergeAt(a.x, a.z), across, trodMid: td.at(a.x, a.z), plants: vq ? { ...vq } : null };
  });
  await page.screenshot({ path: shot });
  return r;
}

test('W146: a taller, seeding verge along the family footpaths (A/B with ?verge=0)', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await frame(page, '', 'docs/shots/world-w146-v1-verge-956x440.png');
  console.log('W146 on', JSON.stringify(on));
  expect(on.verge).toBeGreaterThanOrEqual(1); // the grass blades' material (and the W149 meadow ring's)
  expect(on.mid).toBe(0);
  expect(on.trodMid).toBeGreaterThan(0.5);
  const peak = Math.max(...on.across), at = on.across.indexOf(peak) * 0.1;
  expect(peak).toBeGreaterThan(0.8);
  expect(at).toBeGreaterThan(0.8); // past the trodden strip …
  expect(at).toBeLessThan(3); // … but right beside the path
  expect(on.across[on.across.length - 1]).toBe(0); // 4 m out: plain meadow
  expect(on.plants!.spots).toBeGreaterThan(200); // clumps along every footpath and trail
  expect(on.plants!.shown).toBeGreaterThan(20); // and some round the hero
  expect(on.plants!.shown).toBeLessThanOrEqual(900);
  const off = await frame(page, '&verge=0', 'docs/shots/world-w146-v1-verge-off-956x440.png');
  console.log('W146 off', JSON.stringify({ verge: off.verge, peak: Math.max(...off.across) }));
  expect(off.verge).toBe(0);
  expect(off.plants?.spots ?? 0).toBe(0);
  expect(Math.max(...off.across)).toBe(0);
  await browser.close();
});
