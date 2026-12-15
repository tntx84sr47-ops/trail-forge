import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-WILDSIGNS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * the beaver dam on the quiet brook from downstream, the lodge and the gnawed stumps from the bank; Low draws nothing;
 * ?wildsigns=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Site = { river: string; x: number; z: number; surface: number; flow: number; width: number; side: number; lodge: { x: number; z: number; r: number }; stumps: { x: number; z: number }[] };
type M = { kind: 'mole' | 'ant'; x: number; z: number; r: number };
type T = { pts: { x: number; z: number; on: boolean }[]; to: string };
type WI = { on: boolean; reach: number; moundReach: number; trailReach: number; trails: T[]; hidden: boolean; beavers: Site[]; shown: { beaver: number; stump: number; mole: number; ant: number }; near(x: number, z: number, r: number): M[] };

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

const look = (page: import('@playwright/test').Page, eye: [number, number], up: number, at: [number, number, number], quality = 'high') =>
  page.evaluate(([ex, ez, u, ax, ay, az, q]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const p = tf.state.player.position;
    p.x = (ex as number) + 18; p.z = (ez as number) + 18; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex as number, tf.heightAt(ex as number, ez as number) + (u as number), ez as number], [ax as number, ay as number, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], at[2], quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfWildSigns: WI }).__tfWildSigns)) as Omit<WI, 'near'>);

test('GFX-WILDSIGNS S1: beaver dam, lodge and gnawed stumps on the quiet brook', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.beavers.length).toBeGreaterThanOrEqual(1);
  const b = all.beavers.find((q) => q.river === 'quiet') ?? all.beavers[0]!;
  expect(b.stumps.length).toBeGreaterThan(4);
  const tx = Math.sin(b.flow), tz = Math.cos(b.flow);
  const nx = tz * b.side, nz = -tx * b.side;
  // the dam: from 12 m downstream and a little to the lodge's bank, looking upstream at it
  await look(page, [b.x + tx * 12 + nx * 3, b.z + tz * 12 + nz * 3], 2.2, [b.x, b.surface + 0.2, b.z]);
  await page.waitForTimeout(4000);
  const s1 = await info(page);
  expect(s1.reach).toBe(200);
  expect(s1.shown.beaver).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-beaver-dam-956x440.png' });
  // the lodge and the stumps: from the lodge's bank, 9 m back and 6 m downstream of the lodge
  await look(page, [b.lodge.x + nx * 9 + tx * 6, b.lodge.z + nz * 9 + tz * 6], 2.0, [b.lodge.x, b.surface + 0.5, b.lodge.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-beaver-lodge-956x440.png' });
  // the stumps: from 4 m off their middle, looking at it
  const sx = b.stumps.reduce((a, q) => a + q.x, 0) / b.stumps.length, sz = b.stumps.reduce((a, q) => a + q.z, 0) / b.stumps.length;
  const st = [...b.stumps].sort((p, q) => Math.hypot(p.x - sx, p.z - sz) - Math.hypot(q.x - sx, q.z - sz))[0]!;
  await page.evaluate(([x, z]) => { (window as unknown as { __tfStumpY?: number }).__tfStumpY = (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number); }, [st.x, st.z] as const);
  const sy = await page.evaluate(() => (window as unknown as { __tfStumpY: number }).__tfStumpY);
  await look(page, [st.x - tx * 4 + nx * 1.5, st.z - tz * 4 + nz * 1.5], 1.3, [st.x, sy + 0.3, st.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-gnawed-stumps-956x440.png' });
  await look(page, [b.lodge.x + nx * 9 + tx * 6, b.lodge.z + nz * 9 + tz * 6], 2.0, [b.lodge.x, b.surface + 0.5, b.lodge.z], 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&wildsigns=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfWildSigns?: WI }).__tfWildSigns?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-WILDSIGNS S2: a line of molehills in the meadow, an anthill under the pines', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfWildSigns: WI }).__tfWildSigns.near(0, 0, 1000))) as M[]);
  const moles = all.filter((m) => m.kind === 'mole'), ants = all.filter((m) => m.kind === 'ant');
  expect(moles.length).toBeGreaterThan(500);
  expect(ants.length).toBeGreaterThan(10);
  // the longest run: the mole hill with most others within 10 m
  const near = (m: M) => moles.filter((o) => Math.hypot(o.x - m.x, o.z - m.z) < 10).length;
  const run = [...moles].sort((a, b) => near(b) - near(a))[0]!;
  const gy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [run.x, run.z] as const);
  await look(page, [run.x + 7, run.z + 5], 2.2, [run.x, gy, run.z]);
  await page.waitForTimeout(3500);
  const s1 = await info(page);
  expect(s1.moundReach).toBe(95);
  expect(s1.shown.mole).toBeGreaterThan(4);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-molehills-956x440.png' });
  const ant = [...ants].sort((a, b) => b.r - a.r)[0]!;
  const ay = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [ant.x, ant.z] as const);
  await look(page, [ant.x + 3.2, ant.z + 2.4], 1.5, [ant.x, ay + 0.4, ant.z]);
  await page.waitForTimeout(3500);
  expect((await info(page)).shown.ant).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-anthill-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WILDSIGNS S3: a game trail from the woods down to the water', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.trails.length).toBeGreaterThan(10);
  // a long trail to a calm river, seen from above its middle looking down it toward the water
  const t = [...all.trails].filter((q) => q.to !== 'ridge_run').sort((a, b) => b.pts.length - a.pts.length)[0] ?? all.trails[0]!;
  const m = t.pts[Math.floor(t.pts.length * 0.35)]!, end = t.pts[t.pts.length - 1]!;
  const back = t.pts[Math.max(0, Math.floor(t.pts.length * 0.35) - 6)]!;
  const ey = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [end.x, end.z] as const);
  await look(page, [back.x, back.z], 3.2, [end.x, ey, end.z]);
  await page.waitForTimeout(3500);
  expect((await info(page)).trailReach).toBe(180);
  await page.screenshot({ path: 'docs/shots/liveops-wildsigns-game-trail-956x440.png' });
  void m;
  expect(errors).toEqual([]);
  await browser.close();
});
