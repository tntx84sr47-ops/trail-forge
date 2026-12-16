import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W122 V1-COUNTRYSIDE in the real client: LIVEOPS GFX-WOODFLOOR (leaf litter, ferns, stumps, branches,
 * toadstools, stones) now grows under the family (v1) woods too, through WORLD's v1 env (the v1 woods density and the
 * W114 keep-clear). `?woodfloor=0` = before. 956x440 touch, SwiftShader (not an iPhone).
 * Stage 2: GFX-WILDSIGNS on v1 too: molehill runs in the meadows, wood-ant hills in the woods.
 * Shots: docs/shots/world-w122-v1-woodfloor-956x440.png (after), …-before-… (?woodfloor=0), …-v1-molehills-….
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type WF = { reach: number; items: number; byKind: Record<string, number>; find(region: string, x: number, z: number, r: number): { x: number; z: number; d: number } | null };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + q + '&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    tf.command({ type: 'setQuality', q: 'high' });
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

/** Stand at the edge of the densest v1 wood near the camp (found once with the env), looking in. */
async function look(page: Page, spot: { x: number; z: number } | null): Promise<{ x: number; z: number }> {
  return page.evaluate(async (sp) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const wf = (window as unknown as { __tfWoodFloor?: WF }).__tfWoodFloor;
    const c = tf.state.camp;
    const s = sp ?? wf!.find('wild', c.x, c.z, 220)!;
    const p = tf.state.player.position;
    p.x = s.x + 30; p.z = s.z + 30; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const ex = s.x - 4, ez = s.z - 4;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [s.x + 6, tf.heightAt(s.x + 6, s.z + 6) + 0.2, s.z + 6]);
    await new Promise((r) => setTimeout(r, 3000));
    return { x: s.x, z: s.z };
  }, spot);
}

test('W122: the forest floor under the family (v1) woods', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '?world=1&bgfast=1');
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.worldV ?? 1)).toBe(1);
  await page.waitForFunction(() => !!(window as unknown as { __tfWoodFloor?: WF }).__tfWoodFloor?.find, null, { timeout: 30_000 });
  const spot = await look(page, null);
  await page.waitForFunction(() => ((window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor.items ?? 0) > 0, null, { timeout: 30_000 });
  const wf = await page.evaluate(() => { const w = (window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor; return { reach: w.reach, items: w.items, byKind: { ...w.byKind } }; });
  console.log('W122 v1 woodfloor', JSON.stringify({ spot, ...wf }));
  expect(wf.reach).toBeGreaterThan(0);
  expect(wf.items).toBeGreaterThan(20);
  expect(wf.byKind.litter ?? 0).toBeGreaterThan(0);
  expect((wf.byKind.fern ?? 0) + (wf.byKind.stump ?? 0) + (wf.byKind.branch ?? 0)).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-w122-v1-woodfloor-956x440.png' });
  // Stage 2: GFX-WILDSIGNS on v1 (molehills in the meadows, anthills at the wood edges).
  await page.waitForFunction(() => !!(window as unknown as { __tfWildSigns?: { near?: unknown } }).__tfWildSigns?.near, null, { timeout: 30_000 });
  const ws = await page.evaluate(() => {
    const w = (window as unknown as { __tfWildSigns: { near: (x: number, z: number, r: number) => { kind: string }[] }; __tf: TF }).__tfWildSigns;
    const c = (window as unknown as { __tf: { state: { camp: { x: number; z: number } } } }).__tf.state.camp;
    const by: Record<string, number> = {};
    for (const m of w.near(c.x, c.z, 400)) by[m.kind] = (by[m.kind] ?? 0) + 1;
    return by;
  });
  console.log('W122 v1 wildsigns', JSON.stringify(ws));
  expect(ws.mole ?? 0).toBeGreaterThan(0);
  expect(ws.ant ?? 0).toBeGreaterThan(0);
  const mole = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const w = (window as unknown as { __tfWildSigns: { near: (x: number, z: number, r: number) => { kind: string; x: number; z: number }[]; shown: Record<string, number> } }).__tfWildSigns;
    const c = tf.state.camp;
    const m = w.near(c.x, c.z, 160).filter((k) => k.kind === 'mole').sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]!;
    const p = tf.state.player.position;
    p.x = m.x + 6; p.z = m.z + 6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const ex = m.x - 5, ez = m.z - 3;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.6, ez], [m.x + 3, tf.heightAt(m.x + 3, m.z + 2), m.z + 2]);
    await new Promise((r) => setTimeout(r, 3000));
    return { x: m.x, z: m.z, shown: { ...w.shown } };
  });
  console.log('W122 v1 mole', JSON.stringify(mole));
  expect(mole.shown.mole ?? 0).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-w122-v1-molehills-956x440.png' });
  await open(page, '?world=1&bgfast=1&woodfloor=0');
  await look(page, spot);
  await page.screenshot({ path: 'docs/shots/world-w122-v1-woodfloor-before-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
