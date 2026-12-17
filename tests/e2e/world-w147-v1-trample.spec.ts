import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W147 V1-TRAMPLE: the hero walks through the tall seeding grass of a footpath verge (W146); the clumps the hero
 * brushed lie bent out of the track and stand back up over about a minute. A/B against ?trample=0 from the same spot.
 * 956x440 touch, SwiftShader. Shots: docs/shots/world-w147-v1-trample{,-off}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type VQ = { spots: number; shown: number; fills: number; ms: number };
type TQ = { layers: { name: string; count: number; bent: number; at: { x: number; z: number } | null }[]; pts: number; writes: number; ms: number };
type PT = { paths: { id: string; pts: { x: number; z: number }[] }[] };

async function frame(page: Page, q: string, shot: string) {
  await page.goto(APP + '?world=1&jac=0&bgfast=1' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPaths?: PT }).__tfPaths?.paths.length ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pt = (window as unknown as { __tfPaths: PT }).__tfPaths;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.4; }, 100);
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const path = pt.paths.find((p) => p.id.startsWith('side-'))!;
    const i = Math.floor(path.pts.length * 0.45);
    const a = path.pts[i]!, b = path.pts[i + 6]!;
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x; p.z = a.z;
    await new Promise((res) => setTimeout(res, 3500));
    // the hero steps off the path into the verge on its left (as seen up the path) and walks 10 m through the tall grass
    const side = 1.6;
    for (let s = -1; s <= 9; s += 0.15) {
      p.x = a.x + ux * s + uz * side; p.z = a.z + uz * s - ux * side;
      await new Promise((res) => setTimeout(res, 60));
    }
    await new Promise((res) => setTimeout(res, 600));
    const walked = JSON.parse(JSON.stringify((window as unknown as { __tfTrample?: TQ }).__tfTrample ?? null));
    // then on up the path; the camera on the path behind, looking along it at the track
    p.x = a.x + ux * 22; p.z = a.z + uz * 22;
    await new Promise((res) => setTimeout(res, 1200));
    // frame the walked-through stretch: standing in the verge beside the start of the track, looking along it
    const mid = { x: a.x + ux * 4 + uz * side, z: a.z + uz * 4 - ux * side };
    const o = side + 1.1, ex = a.x - ux * 1.5 + uz * o, ez = a.z - uz * 1.5 - ux * o;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.25, ez], [mid.x, tf.heightAt(mid.x, mid.z), mid.z]);
    await new Promise((res) => setTimeout(res, 2000));
    const tq = (window as unknown as { __tfTrample?: TQ }).__tfTrample;
    return { walked, mid, after: tq ? { layers: tq.layers, pts: tq.pts, writes: tq.writes, ms: tq.ms } : null };
  });
  await page.screenshot({ path: shot });
  return r;
}

test('W147: tall verge grass bends where the hero walked through it (A/B with ?trample=0)', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await frame(page, '', 'docs/shots/world-w147-v1-trample-956x440.png');
  console.log('W147 on', JSON.stringify(on));
  const verge = (r: typeof on) => r.after?.layers.find((l) => l.name === 'v1-verge');
  expect(on.walked.pts).toBeGreaterThan(20); // a footfall every 35 cm of the 10 m walk
  expect(verge(on)!.count).toBeGreaterThan(20);
  expect(verge(on)!.bent).toBeGreaterThan(3); // the clumps the hero walked through …
  expect(verge(on)!.bent).toBeLessThan(verge(on)!.count / 2); // … not the whole verge
  expect(on.after!.ms).toBeLessThan(8);
  const off = await frame(page, '&trample=0', 'docs/shots/world-w147-v1-trample-off-956x440.png');
  console.log('W147 off', JSON.stringify(off));
  expect(verge(off)!.bent).toBe(0);
  await browser.close();
});
