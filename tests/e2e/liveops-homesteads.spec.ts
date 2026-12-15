import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HOMESTEADS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world): the kitchen
 * gardens, washing lines, orchards and bee yards (bees in the air) of the Lakeside and Meadow villages, seen from the village side; the washing line again in
 * the rain (laundry taken in, the basket full); the cloth swings in the wind; ?homesteads=0 adds nothing.
 * SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type L = { id: string; village: string; kind: string; x: number; z: number; yaw: number; w: number; d: number };
type W = { id: string; village: string; kind: string; pts: { x: number; z: number }[] };
type HI = { walls: W[]; wallsShown: number; lots: L[]; hidden: boolean; shown: number; laundryOut: boolean; swing: number; beesFlying: number };

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.waitForTimeout(2500);
  return { browser, page, errors };
}

const look = (page: import('@playwright/test').Page, id: string, weather: string) =>
  page.evaluate(([lid, wx]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const l = (window as unknown as { __tfHomesteads: HI }).__tfHomesteads.lots.find((q) => q.id === lid)!;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.45;
    tf.state.weather = wx;
    // from the village side (−z of the lot), a little to one side, looking out over it
    const dx = Math.sin(l.yaw), dz = Math.cos(l.yaw), sx = dz, sz = -dx;
    const far = l.kind === 'washing' ? 6.5 : l.kind === 'orchard' ? 12 : l.kind === 'bees' ? 4.2 : 7.5;
    // the bee yard from the front, where the hive mouths and the flowers are (+z, away from the houses)
    const fr = l.kind === 'bees' ? -1 : 1;
    const ex = l.x - fr * dx * far + sx * far * 0.5, ez = l.z - fr * dz * far + sz * far * 0.5;
    const p = tf.state.player.position;
    p.x = ex - fr * dx * 20; p.z = ez - fr * dz * 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const ty = tf.heightAt(l.x, l.z);
    const eyeH = l.kind === 'washing' ? 2.4 : l.kind === 'orchard' ? 4.6 : l.kind === 'bees' ? 1.9 : 3.6;
    const atH = l.kind === 'washing' ? 1.2 : l.kind === 'orchard' ? 1.8 : l.kind === 'bees' ? 0.6 : 0.3;
    tf.camAt([ex, tf.heightAt(ex, ez) + eyeH, ez], [l.x, ty + atH, l.z]);
    return l.kind;
  }, [id, weather] as const);

test('GFX-HOMESTEADS H1–H3: gardens, washing lines, orchards, bee yards, walls and hedges round the villages', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfHomesteads: HI }).__tfHomesteads)) as HI);
  expect(info.lots.length).toBeGreaterThanOrEqual(10);
  const pick = info.lots.filter((l) => l.village === 'lakeside' || l.village === 'meadow');
  expect(pick.length).toBeGreaterThanOrEqual(8);
  expect(pick.some((l) => l.kind === 'orchard')).toBe(true);
  expect(pick.some((l) => l.kind === 'bees')).toBe(true);
  let washing = '';
  for (const l of pick) {
    await look(page, l.id, 'clear');
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `docs/shots/liveops-homesteads-${l.id.replace(/:/g, '-')}-956x440.png` });
    const st = await page.evaluate(() => { const h = (window as unknown as { __tfHomesteads: HI }).__tfHomesteads; return { shown: h.shown, out: h.laundryOut, swing: h.swing, bees: h.beesFlying }; });
    if (l.kind === 'bees') expect(st.bees).toBeGreaterThan(0);
    expect(st.shown).toBeGreaterThanOrEqual(1);
    expect(st.shown).toBeLessThanOrEqual(6); // one village's lots, never the whole world's
    if (l.kind === 'washing') {
      washing = l.id;
      expect(st.out).toBe(true);
      expect(st.swing).toBeGreaterThan(0.05);
    }
  }
  // H3: a dry-stone wall (Lakeside) and a hedgerow (Meadow) along a road out of the village, seen along the verge
  for (const village of ['lakeside', 'meadow']) {
    const w = info.walls.filter((q) => q.village === village).sort((a, b) => b.pts.length - a.pts.length)[0];
    expect(w, village).toBeTruthy();
    const kind = await page.evaluate((wid) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const run = (window as unknown as { __tfHomesteads: HI }).__tfHomesteads.walls.find((q) => q.id === wid)!;
      tf.state.timeOfDay = 0.45; tf.state.weather = 'clear';
      const a = run.pts[0]!, b = run.pts[Math.min(run.pts.length - 1, 12)]!;
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
      // stand behind the start, a little to the side, looking along the wall
      const ex = a.x - tx * 5 - tz * 3, ez = a.z - tz * 5 + tx * 3;
      const p = tf.state.player.position;
      p.x = ex - tx * 15; p.z = ez - tz * 15; p.y = tf.heightAt(p.x, p.z) + 0.1;
      tf.camAt([ex, tf.heightAt(ex, ez) + 2.2, ez], [b.x, tf.heightAt(b.x, b.z) + 0.5, b.z]);
      return run.kind;
    }, w!.id);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `docs/shots/liveops-homesteads-${village}-${kind}-wall-956x440.png` });
    expect(await page.evaluate(() => (window as unknown as { __tfHomesteads: HI }).__tfHomesteads.wallsShown)).toBeGreaterThanOrEqual(1);
  }
  // rain: the washing is taken in
  expect(washing).not.toBe('');
  await look(page, washing, 'rain');
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as unknown as { __tfHomesteads: HI }).__tfHomesteads.laundryOut)).toBe(false);
  // and the bees stay in
  expect(await page.evaluate(() => (window as unknown as { __tfHomesteads: HI }).__tfHomesteads.beesFlying)).toBe(0);
  await page.screenshot({ path: `docs/shots/liveops-homesteads-${washing.replace(/:/g, '-')}-rain-956x440.png` });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&homesteads=0');
  expect(await off.page.evaluate(() => !!(window as unknown as { __tfHomesteads?: unknown }).__tfHomesteads)).toBe(false);
  await off.browser.close();
});
