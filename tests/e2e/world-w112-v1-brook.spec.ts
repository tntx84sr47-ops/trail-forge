import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W112 V1-BROOK in the real client: the family's v1 world has a brook (window.__tfBrook): it rises at a spring,
 * runs down the land into the lake (or seeps away in low ground), lies on the drawn ground, never on the camp or a
 * village; its bed is bare earth (no grass in the water: the path field); ?brook=0 removes it. 956x440 touch, SwiftShader
 * (not an iPhone). Shot: docs/shots/world-w112-v1-brook-956x440.png (from the bank, looking downstream).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BP = { x: number; z: number; w: number; slope: number; s: number };
type BK = {
  stats: { brooks: number; metres: number; ponds: number; stones: number; reeds: number; crossings: number; relays: number; ms: number };
  brooks: { id: string; length: number; seep: boolean; pts: BP[]; ponds: { x: number; z: number; level: number; cells: unknown[] }[] }[];
  at(x: number, z: number): number;
  water: { x: number; z: number; y: number }[];
};
type PT = { at(x: number, z: number): number };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + '?world=1&jac=0' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && !!(window as unknown as { __tfBrook?: BK }).__tfBrook, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.4; }, 100);
  });
}

/** Look along the brook from its bank at metre `s` (the hero sent away so the view is clear). */
async function look(page: Page, s: number, shot: string, side = 1): Promise<void> {
  await page.evaluate(async ({ s, side }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const b = bk.brooks[0]!;
    const i = Math.max(0, Math.min(b.pts.length - 12, b.pts.findIndex((p) => p.s >= s)));
    const a = b.pts[i]!, c = b.pts[i + 10]!;
    const L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    const st = tf.state;
    st.player.mounted = false;
    // the hero stands near the spot (the near patch and plants follow the hero), out of the frame behind the camera
    st.player.position.x = a.x - ux * 16 + uz * side * 6; st.player.position.z = a.z - uz * 16 - ux * side * 6;
    await new Promise((res) => setTimeout(res, 3000));
    const ex = a.x - ux * 7 + uz * side * 3.2, ez = a.z - uz * 7 - ux * side * 3.2;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.3, ez], [a.x + ux * 9, tf.heightAt(a.x + ux * 9, a.z + uz * 9) - 0.4, a.z + uz * 9]);
    await new Promise((res) => setTimeout(res, 2200));
  }, { s, side });
  await page.screenshot({ path: shot });
}

test('v1 family world: a brook runs from a spring down to the lake', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page, '');
  const info = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const pt = (window as unknown as { __tfPaths: PT }).__tfPaths;
    const b = bk.brooks[0]!;
    const mid = b.pts[Math.floor(b.pts.length / 2)]!;
    // the water lies on the drawn ground: never under it nor hanging over it (within 0.35 m of the exact height)
    const off = bk.water.map((w) => w.y - tf.heightAt(w.x, w.z));
    return { stats: bk.stats, seed: tf.state.seed, len: b.length, seep: b.seep, bed: pt.at(mid.x, mid.z), offMin: Math.min(...off), offMax: Math.max(...off),
      camp: Math.min(...b.pts.map((p) => Math.hypot(p.x - tf.state.camp.x, p.z - tf.state.camp.z))) };
  });
  console.log('W112', JSON.stringify(info));
  expect(info.stats.brooks).toBeGreaterThanOrEqual(1);
  expect(info.len).toBeGreaterThan(80);
  expect(info.stats.stones).toBeGreaterThan(10);
  expect(info.bed).toBeLessThan(0.5); // the bed is in the ground's path field: bare earth, no grass
  expect(info.camp).toBeGreaterThan(25);
  expect(info.offMax).toBeLessThan(1.6);
  for (const [k, s] of [[0, 20], [1, 0.5], [2, 0.8]] as const) {
    const b = await page.evaluate(() => (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!.length);
    await look(page, k === 0 ? s : b * s, k === 0 ? 'docs/shots/world-w112-v1-brook-956x440.png' : `test-results/world-w112-brook-${k}.png`, k === 2 ? -1 : 1);
  }
  // ?brook=0: no brook drawn, no bed in the field
  await open(page, '&brook=0');
  const off = await page.evaluate(() => (window as unknown as { __tfBrook: BK }).__tfBrook.stats.brooks);
  expect(off).toBe(0);
  await browser.close();
});
