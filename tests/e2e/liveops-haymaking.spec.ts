import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HAYMAKING at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * H1 a hay meadow by a village — the mown stubble swaths, windrows and haycocks; H2 the thatched hayrick; H3 the
 * drying racks and the mowers' tools; Low draws
 * nothing; ?haymaking=0 adds nothing. SwiftShader: colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type ME = { village: string; x: number; z: number; yaw: number; len: number; wid: number; mown: number };
type RK = { village: string; x: number; z: number; yaw: number };
type SI = { on: boolean; reach: number; meadows: ME[]; ricks: RK[]; racks: RK[]; shown: { meadows: number; stubbleTris: number; windrows: number; cocks: number; ricks: number; racks: number; tools: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfHaymaking: SI }).__tfHaymaking)) as SI);



const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

test('GFX-HAYMAKING H1–H2: a hay meadow being mown, its windrows and haycocks, the rick', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfHaymaking: SI }).__tfHaymaking.meadows.length > 0, null, { timeout: 90_000 });
  const i0 = await info(page);
  expect(i0.meadows.length).toBeGreaterThanOrEqual(3);
  expect(i0.ricks.length).toBeGreaterThanOrEqual(2);
  for (const [k, m] of i0.meadows.slice(0, 2).entries()) {
    // from beyond the mown side's corner, up a little, looking across the swaths toward the meadow's middle
    const xx = Math.cos(m.yaw), xz = -Math.sin(m.yaw), zx = Math.sin(m.yaw), zz = Math.cos(m.yaw);
    const ex = m.x - xx * (m.wid / 2 + 6) - zx * (m.len / 2 + 4), ez = m.z - xz * (m.wid / 2 + 6) - zz * (m.len / 2 + 4);
    const y = await hAt(page, m.x, m.z);
    await look(page, [ex, ez], 3.2, [m.x - xx * m.wid * 0.15, y, m.z - xz * m.wid * 0.15]);
    await page.waitForTimeout(4500);
    const i = await info(page);
    expect(i.reach).toBeGreaterThan(0);
    expect(i.shown.meadows).toBeGreaterThan(0);
    expect(i.shown.stubbleTris).toBeGreaterThan(50);
    expect(i.shown.windrows + i.shown.cocks).toBeGreaterThan(1);
    await page.screenshot({ path: `docs/shots/liveops-haymaking-meadow${k ? '-2' : ''}-956x440.png` });
  }
  const r = i0.ricks[0]!;
  const yr = await hAt(page, r.x, r.z);
  await look(page, [r.x + Math.cos(r.yaw) * 9 + Math.sin(r.yaw) * 6, r.z - Math.sin(r.yaw) * 9 + Math.cos(r.yaw) * 6], 1.8, [r.x, yr + 1.8, r.z]);
  await page.waitForTimeout(4500);
  expect((await info(page)).shown.ricks).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-haymaking-rick-956x440.png' });
  await look(page, [0, 0], 2, [5, 0, 5], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HAYMAKING H3: hay hung on a drying rack by the meadow', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfHaymaking: SI }).__tfHaymaking.racks.length > 0, null, { timeout: 90_000 });
  const i0 = await info(page);
  expect(i0.racks.length).toBeGreaterThanOrEqual(2);
  const r = i0.racks[0]!;
  // from outside the meadow, off the rack's end and side: its hay wall in perspective, the meadow beyond
  const xx = Math.cos(r.yaw), xz = -Math.sin(r.yaw), zx = Math.sin(r.yaw), zz = Math.cos(r.yaw);
  const y = await hAt(page, r.x, r.z);
  await look(page, [r.x + xx * 6 + zx * 7, r.z + xz * 6 + zz * 7], 1.6, [r.x - xx * 3, y + 1, r.z - xz * 3]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.racks).toBeGreaterThan(0);
  expect(i.shown.tools).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-haymaking-rack-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HAYMAKING: ?haymaking=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&haymaking=0');
  expect(await page.evaluate(() => (window as unknown as { __tfHaymaking?: unknown }).__tfHaymaking === undefined)).toBe(true);
  await browser.close();
});
