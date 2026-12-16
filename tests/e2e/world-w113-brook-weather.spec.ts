import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W113 BROOK-WEATHER in the real client: the family world's brook (W112) lives with the rain. A storm raises its
 * swell on the rain-puddle clock (window.__tfBrook.stats.swell); in spate it is wider, higher, faster and brown. A walk
 * through it splashes and soaks the feet like a puddle (window.__tfTracks.brookSteps, __tfPuddles splashes). Same camera
 * dry vs in spate (setSwell). 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w113-brook-weather-956x440.png
 * (in spate after a storm).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BP = { x: number; z: number; w: number; s: number };
type BK = { stats: { brooks: number; swell: number; weather: string }; brooks: { pts: BP[] }[]; setSwell(v: number | null): void; waterY(x: number, z: number): number | null };

async function open(page: Page): Promise<void> {
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfBrook?: BK }).__tfBrook?.stats.brooks ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    (window as unknown as { __wx: string }).__wx = 'clear';
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = (window as unknown as { __wx: string }).__wx; st.timeOfDay = 0.42; }, 100);
  });
}

/** The camera on the bank looking downstream at metre `s` of the brook (the hero 16 m back). */
async function frame(page: Page, s: number): Promise<void> {
  await page.evaluate(async (s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const b = (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!;
    const i = Math.max(0, Math.min(b.pts.length - 12, b.pts.findIndex((p) => p.s >= s)));
    const a = b.pts[i]!, c = b.pts[i + 10]!;
    const L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    const st = tf.state;
    st.player.mounted = false;
    st.player.position.x = a.x - ux * 16 + uz * 6; st.player.position.z = a.z - uz * 16 - ux * 6;
    await new Promise((res) => setTimeout(res, 2500));
    const ex = a.x - ux * 6 + uz * 2.6, ez = a.z - uz * 6 - ux * 2.6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.1, ez], [a.x + ux * 8, tf.heightAt(a.x + ux * 8, a.z + uz * 8) - 0.4, a.z + uz * 8]);
    await new Promise((res) => setTimeout(res, 1800));
  }, s);
}

test('v1 family world: the brook swells in a storm, and a walk through it splashes', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  // a storm: the swell rises on its own (40 s to full), the weather follows the state
  const rise = await page.evaluate(async () => {
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const before = bk.stats.swell;
    (window as unknown as { __wx: string }).__wx = 'storm';
    // the clock steps with the frames (at most 0.25 s each): slow SwiftShader frames fill it slower than real time
    for (let k = 0; k < 60 && bk.stats.swell <= 0.05; k++) await new Promise((res) => setTimeout(res, 500));
    return { before, after: bk.stats.swell, weather: bk.stats.weather };
  });
  console.log('W113 rise', JSON.stringify(rise));
  expect(rise.before).toBeLessThan(0.02);
  expect(rise.weather).toBe('storm');
  expect(rise.after).toBeGreaterThan(0.05);
  // same view: dry, then in spate (held), the water wider at the swollen width
  await page.evaluate(() => { (window as unknown as { __wx: string }).__wx = 'clear'; (window as unknown as { __tfBrook: BK }).__tfBrook.setSwell(0); });
  await frame(page, 20);
  await page.screenshot({ path: 'test-results/world-w113-brook-dry.png' });
  const wide = await page.evaluate(() => {
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const b = bk.brooks[0]!, p = b.pts[Math.floor(b.pts.length / 2)]!, q = b.pts[Math.floor(b.pts.length / 2) + 2]!;
    const L = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;
    const off = p.w / 2 + 0.12; // just past the dry water's edge
    bk.setSwell(0);
    const dry = bk.waterY(p.x + nx * off, p.z + nz * off);
    bk.setSwell(1);
    const spate = bk.waterY(p.x + nx * off, p.z + nz * off);
    return { dry, spate };
  });
  expect(wide.dry).toBeNull();
  expect(wide.spate).not.toBeNull();
  await frame(page, 20);
  await page.screenshot({ path: 'docs/shots/world-w113-brook-weather-956x440.png' });
  // a walk across the brook: steps in the water splash and soak the feet (no print under water)
  const walk = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const tr = (window as unknown as { __tfTracks: { brookSteps: number; splashes: number } }).__tfTracks;
    bk.setSwell(0.5);
    const b = bk.brooks[0]!, p = b.pts[Math.floor(b.pts.length * 0.6)]!, q = b.pts[Math.floor(b.pts.length * 0.6) + 2]!;
    const L = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;
    const st = tf.state;
    const before = tr.brookSteps;
    for (let k = 0; k <= 50; k++) {
      const t = -4 + (8 * k) / 50;
      st.player.position.x = p.x + nx * t; st.player.position.z = p.z + nz * t;
      await new Promise((res) => setTimeout(res, 70));
    }
    return { steps: tr.brookSteps - before, splashes: tr.splashes };
  });
  console.log('W113 walk', JSON.stringify(walk));
  expect(walk.steps).toBeGreaterThan(0);
  await browser.close();
});
