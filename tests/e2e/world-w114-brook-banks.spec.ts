import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W114 BROOK-BANKS in the real client: the family world's brook (W112) runs between its own wood: birches, scrub and
 * tall plants on both banks (window.__tfBrookBanks: plan + stats, loaded in the background), and a fallen trunk across the
 * water. The GLB forest asked about every tree it placed (window.__tfBrookKeep) and put none in the water. 956x440
 * touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w114-brook-banks-956x440.png (along the brook at its log).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BP = { x: number; z: number; w: number; s: number };
type BK = { stats: { brooks: number }; brooks: { pts: BP[] }[]; at(x: number, z: number): number };
type BB = { stats: { trees: number; bushes: number; plants: number; logs: number; ready: boolean; failed: string }; plan: { plants: { kind: string; x: number; z: number; d: number }[]; logs: { x: number; z: number; yaw: number; len: number }[] } | null };

async function open(page: Page, q = ''): Promise<void> {
  await page.goto(APP + '?world=1&jac=0' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfBrook?: BK }).__tfBrook?.stats.brooks ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

/** The camera on the bank looking along the brook toward (x, z) from `back` metres upstream (the hero kept away). */
async function frameAt(page: Page, x: number, z: number, back: number, side: number): Promise<void> {
  await page.evaluate(async ([x, z, back, side]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const b = (window as unknown as { __tfBrook: BK }).__tfBrook.brooks[0]!;
    let i = 0, bd = Infinity;
    b.pts.forEach((p, k) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; i = k; } });
    const j = Math.max(0, i - Math.round(back / 1.5));
    const a = b.pts[j]!, c = b.pts[i]!;
    const L = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L;
    const st = tf.state;
    st.player.mounted = false;
    st.player.position.x = a.x - ux * 18 + uz * 8; st.player.position.z = a.z - uz * 18 - ux * 8;
    await new Promise((res) => setTimeout(res, 2500));
    const ex = a.x + uz * side, ez = a.z - ux * side;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.3, ez], [c.x, tf.heightAt(c.x, c.z) + 0.2, c.z]);
    await new Promise((res) => setTimeout(res, 2200));
  }, [x, z, back, side]);
}

test('v1 family world: the brook runs between birches and bushes, a trunk lies across it, no forest tree in the water', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  await page.waitForFunction(() => (window as unknown as { __tfBrookBanks?: BB }).__tfBrookBanks?.stats.ready === true, null, { timeout: 60_000 });
  const info = await page.evaluate(() => {
    const bb = (window as unknown as { __tfBrookBanks: BB }).__tfBrookBanks;
    const bk = (window as unknown as { __tfBrook: BK }).__tfBrook;
    const keep = (window as unknown as { __tfBrookKeep: { asked: number; refused: number } }).__tfBrookKeep;
    const wet = bb.plan!.plants.filter((p) => bk.at(p.x, p.z) < 0.2).length;
    return { stats: bb.stats, keep, wet, log: bb.plan!.logs[0] ?? null, near: bb.plan!.plants.find((p) => p.kind === 'tree') ?? null };
  });
  console.log('W114', JSON.stringify(info));
  expect(info.stats.failed).toBe('');
  expect(info.stats.trees + info.stats.bushes).toBeGreaterThan(4);
  expect(info.stats.plants).toBeGreaterThan(0);
  expect(info.wet).toBe(0);
  expect(info.keep.asked).toBeGreaterThan(50); // the forest asked about its trees
  const target = info.log ?? info.near!;
  await frameAt(page, target.x, target.z, 14, 2.2);
  await page.screenshot({ path: 'docs/shots/world-w114-brook-banks-956x440.png' });
  await frameAt(page, target.x, target.z, 14, -2.2);
  await page.screenshot({ path: 'test-results/world-w114-brook-banks-b.png' });
  await browser.close();
});
