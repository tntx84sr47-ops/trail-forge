import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W110 DESIRE-LINES in the real client: on the family's v1 world, walking records wear (window.__tfDesire); many
 * passes wear the grass into a trodden line drawn by the ground shader (a well-used line to a spot by the lake, a fainter
 * one beside it); the lines stay on this device across a reload. ?desire=0 off. 956x440 touch, SwiftShader (not an
 * iPhone). Passes are fast-forwarded with the QA helper (walkN). Shot: docs/shots/world-w110-desire-lines-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type DL = { stats: { on: boolean; worn: number; metres: number; uploads: number; saves: number; loaded: boolean }; walkN(ax: number, az: number, bx: number, bz: number, n: number): void; level(x: number, z: number): number };

test('v1 family world: the family wears its own paths into the grass', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('tf-desire:')) localStorage.removeItem(k); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && !!(window as unknown as { __tfDesire?: DL }).__tfDesire?.stats.on, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const dl = (window as unknown as { __tfDesire: DL }).__tfDesire;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
    // a real walk: the hero moves 20 m in small steps → wear recorded
    const p = st.player.position, c = st.camp;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const ax = c.x + 14, az = c.z + 10;
    for (let s = 0; s <= 40; s++) { p.x = ax + s * 0.5; p.z = az; await new Promise((res) => setTimeout(res, 60)); }
    const metres = dl.stats.metres;
    // fast-forward: a well-used line (camp → a spot 45 m out, bending) and a faint one
    // a direction from the camp with no W106 footpath near (so the shot shows the family's own line, not a path)
    const paths = ((window as unknown as { __tfPaths?: { paths: { pts: { x: number; z: number }[] }[] } }).__tfPaths?.paths ?? []).flatMap((q) => q.pts);
    const clear = (x: number, z: number): boolean => paths.every((q) => Math.hypot(q.x - x, q.z - z) > 14) && tf.heightAt(x, z) > (st.waterLevel ?? 0) + 0.5;
    let ang = 0;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
      let ok = true;
      for (let d = 12; d <= 52; d += 4) if (!clear(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d)) ok = false;
      if (ok) { ang = a; break; }
    }
    const ux = Math.sin(ang), uz = Math.cos(ang);
    const ox = c.x + ux * 12, oz = c.z + uz * 12;
    // bend: out 22 m, then 18 m a little to the side
    const bx = ox + ux * 22 + uz * 4, bz = oz + uz * 22 - ux * 4, ex = bx + ux * 18 + uz * 7, ez = bz + uz * 18 - ux * 7;
    dl.walkN(ox, oz, bx, bz, 60);
    dl.walkN(bx, bz, ex, ez, 60);
    const fx = ox + ux * 30 - uz * 9, fz = oz + uz * 30 + ux * 9; // a fainter line beside it
    dl.walkN(ox, oz, fx, fz, 14);
    await new Promise((res) => setTimeout(res, 2500));
    const lv = { strong: dl.level((ox + bx) / 2, (oz + bz) / 2), faint: dl.level((ox + fx) / 2, (oz + fz) / 2), off: dl.level(ox - uz * 25, oz + ux * 25), ang };
    // the hero steps away, the camera looks down the worn line
    p.x = c.x - 30; p.z = c.z + 30;
    await new Promise((res) => setTimeout(res, 2500));
    const vx = ox - ux * 8 + uz * 6, vz = oz - uz * 8 - ux * 6, tx = ox + ux * 26, tz = oz + uz * 26;
    tf.camAt([vx, tf.heightAt(vx, vz) + 8, vz], [tx, tf.heightAt(tx, tz), tz]);
    await new Promise((res) => setTimeout(res, 1800));
    return { metres, lv, stats: { ...dl.stats }, probe: [(ox + bx) / 2, (oz + bz) / 2] };
  });
  await page.screenshot({ path: 'docs/shots/world-w110-desire-lines-956x440.png' });
  console.log('W110', JSON.stringify(r));
  expect(r.metres).toBeGreaterThan(10);
  expect(r.lv.strong).toBeGreaterThan(0.9);
  expect(r.lv.faint).toBeGreaterThan(0);
  expect(r.lv.faint).toBeLessThan(r.lv.strong);
  expect(r.lv.off).toBe(0);
  expect(r.stats.uploads).toBeGreaterThan(0);
  // kept on this device: after a reload the line is still there
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tfDesire?: DL }).__tfDesire?.stats.on && !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  const after = await page.evaluate((pr: number[]) => { const dl = (window as unknown as { __tfDesire: DL }).__tfDesire; return { loaded: dl.stats.loaded, level: dl.level(pr[0]!, pr[1]!) }; }, r.probe);
  expect(after.loaded).toBe(true);
  expect(after.level).toBeGreaterThan(0.9);
  // off switch
  await page.goto(APP + '?world=1&jac=0&desire=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tfDesire?: DL }).__tfDesire && !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  expect(await page.evaluate(() => (window as unknown as { __tfDesire: DL }).__tfDesire.stats.on)).toBe(false);
  await browser.close();
});
