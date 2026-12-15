import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FALLS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * the tallest fall of the Ridge stream from below (white ropes of water, the plunge pool, wet rocks at the lip), and a
 * white-water reach from its bank; Low draws nothing; ?falls=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Fall = { river: string; x: number; z: number; top: number; fx: number; fz: number; foot: number; drop: number; flow: number; width: number };
type WP = { x: number; z: number; surface: number; s: number; g: number; nx: number; nz: number };
type FI = { on: boolean; reach: number; whiteM: number; falls: Fall[]; reaches: { river: string; pts: WP[] }[]; shown: { pool: number; lip: number; rock: number; spray: number } };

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
    tf.camAt([ex as number, Math.max(tf.heightAt(ex as number, ez as number), ay as number - 1) + (u as number), ez as number], [ax as number, ay as number, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], at[2], quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfFalls: FI }).__tfFalls)) as FI);

test('GFX-FALLS F1: the tallest fall from below, a white-water reach from the bank', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.falls.length).toBeGreaterThanOrEqual(3);
  expect(all.whiteM).toBeGreaterThan(400);
  const f = [...all.falls].sort((a, b) => b.drop - a.drop)[0]!;
  console.log('[falls ' + JSON.stringify({ n: all.falls.length, whiteM: all.whiteM, drop: f.drop, at: [f.x, f.z] }));
  const tx = Math.sin(f.flow), tz = Math.cos(f.flow);
  // the fall: from 14 m below its foot and a little to one side, looking up at the lip
  await look(page, [f.fx + tx * 14 + tz * 4, f.fz + tz * 14 - tx * 4], 2.0, [(f.x + f.fx) / 2, (f.top + f.foot) / 2, (f.z + f.fz) / 2]);
  await page.waitForTimeout(4000);
  const s1 = await info(page);
  expect(s1.reach).toBe(240);
  expect(s1.shown.pool).toBeGreaterThan(0);
  expect(s1.shown.lip).toBeGreaterThan(1);
  await page.screenshot({ path: 'docs/shots/liveops-falls-waterfall-956x440.png' });
  // a white-water reach: the middle of the longest moderately steep reach, from its bank
  const pts = all.reaches.flatMap((r) => r.pts.filter((p) => p.g > 0.12 && p.g < 0.35));
  expect(pts.length).toBeGreaterThan(10);
  const p = pts[Math.floor(pts.length / 2)]!;
  // from 14 m downstream and off to one side, looking upstream along the reach (downstream = (nz, -nx))
  await look(page, [p.x + p.nz * 14 + p.nx * 5, p.z - p.nx * 14 + p.nz * 5], 2.5, [p.x - p.nz * 6, p.surface, p.z + p.nx * 6]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-falls-whitewater-956x440.png' });
  await look(page, [f.fx + tx * 14, f.fz + tz * 14], 2.0, [f.x, f.top, f.z], 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&falls=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfFalls?: FI }).__tfFalls?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-FALLS F2: spray over the pool, wet mossy rocks down the sides of the fall', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  const f = [...all.falls].sort((a, b) => b.drop - a.drop)[0]!;
  const tx = Math.sin(f.flow), tz = Math.cos(f.flow);
  // from the bank 9 m off the foot and 5 m downstream, looking at the pool and the spray over it
  await look(page, [f.fx + tz * 9 + tx * 5, f.fz - tx * 9 + tz * 5], 1.6, [f.fx, f.foot + 1.2, f.fz]);
  await page.waitForTimeout(4000);
  const s = await info(page);
  expect(s.shown.spray).toBeGreaterThanOrEqual(8);
  expect(s.shown.rock).toBeGreaterThan(s.shown.lip);
  await page.screenshot({ path: 'docs/shots/liveops-falls-spray-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
