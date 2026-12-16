import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W115 BROOK-EDGE in the real client: the family world's brook (W112) no longer reads as a paved road. Its bed is a
 * separate field the ground paints as dark wet silt and gravel with damp banks (window.__tfPaths.bedAt: ≤ 0 in the bed),
 * and the water is clear in the shallows with a wandering edge. Two views: along the brook from the bank, and looking
 * down at the water's edge. 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w115-brook-edge-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BP = { x: number; z: number; w: number; s: number };
type BK = { stats: { brooks: number }; brooks: { pts: BP[] }[] };
type PF = { bedAt(x: number, z: number): number; at(x: number, z: number): number };

async function open(page: Page): Promise<void> {
  await page.goto(APP + '?world=1&jac=0' + (process.env.TFQ ?? ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfBrook?: BK }).__tfBrook?.stats.brooks ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

/** Camera at metre `s` of the brook: `back` m upstream, `side` m to the side, `up` m above the ground, looking `ahead` m downstream. */
async function frame(page: Page, s: number, back: number, side: number, up: number, ahead: number): Promise<void> {
  await page.evaluate(async ([s, back, side, up, ahead]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const b = (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!;
    const i = Math.max(0, Math.min(b.pts.length - 12, b.pts.findIndex((p) => p.s >= s)));
    const a = b.pts[i]!, c = b.pts[Math.min(b.pts.length - 1, i + 10)]!;
    const L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    const st = tf.state;
    st.player.mounted = false;
    st.player.position.x = a.x - ux * 20 + uz * 9; st.player.position.z = a.z - uz * 20 - ux * 9;
    await new Promise((res) => setTimeout(res, 2500));
    const ex = a.x - ux * back + uz * side, ez = a.z - uz * back - ux * side;
    const tx = a.x + ux * ahead, tz = a.z + uz * ahead;
    tf.camAt([ex, tf.heightAt(ex, ez) + up, ez], [tx, tf.heightAt(tx, tz) - 0.2, tz]);
    await new Promise((res) => setTimeout(res, 2000));
  }, [s, back, side, up, ahead]);
  // the camp intro talk can open on the way: close it so the shot shows the water
  const skip = page.getByText('Skip all');
  if (await skip.isVisible().catch(() => false)) { await skip.click().catch(() => {}); await page.waitForTimeout(600); }
}

test('v1 family world: the brook lies in a wet earthy bed with damp banks, clear at its edges', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|glsl|program/i.test(m.text())) errors.push(m.text()); });
  await open(page);
  const bed = await page.evaluate(() => {
    const pf = (window as unknown as { __tfPaths: PF }).__tfPaths;
    const b = (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!;
    const p = b.pts[Math.floor(b.pts.length / 2)]!, q = b.pts[Math.floor(b.pts.length / 2) + 2]!;
    const L = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;
    return { centre: pf.bedAt(p.x, p.z), off: pf.bedAt(p.x + nx * (p.w / 2 + 3), p.z + nz * (p.w / 2 + 3)), path: pf.at(p.x, p.z) };
  });
  console.log('W115 bed', JSON.stringify(bed));
  expect(bed.centre).toBeLessThan(0);
  expect(bed.off).toBeGreaterThan(1);
  await frame(page, 30, 6, 2.4, 1.9, 9);
  await page.screenshot({ path: 'docs/shots/world-w115-brook-edge-956x440.png' });
  await frame(page, 30, 2.5, 2.2, 2.6, 2.5);
  await page.screenshot({ path: 'test-results/world-w115-brook-edge-down.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
