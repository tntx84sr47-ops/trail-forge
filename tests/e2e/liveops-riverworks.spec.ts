import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-RIVERWORKS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * R1 a watermill on a river by a village — the mill house, the undershot wheel in the stream, its pier and pit walls,
 * white water; Low draws nothing; ?riverworks=0 adds nothing. SwiftShader: colours and shapes (the wheel turns).
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MI = { river: string; village: string; x: number; z: number; yaw: number; flow: number; surface: number; ground: number };
type FO = { river: string; village: string; x: number; z: number; yaw: number; surface: number; width: number; stones: unknown[] };
type WE = { river: string; x: number; z: number; yaw: number; surface: number; width: number; panels: unknown[] };
type SI = { on: boolean; reach: number; mills: MI[]; fords: FO[]; weirs: WE[]; shown: { mills: number; fords: number; stones: number; weirs: number; panels: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfRiverworks: SI }).__tfRiverworks)) as SI);



test('GFX-RIVERWORKS R1: a watermill on a river by a village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfRiverworks: SI }).__tfRiverworks.mills.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.mills.length).toBeGreaterThanOrEqual(2);
  for (const [k, m] of i0.mills.slice(0, 2).entries()) {
    // from across the river and a little downstream, looking at the wheel and the house
    const a = m.yaw + 0.55 * m.flow;
    const wx = m.x + Math.sin(m.yaw) * 1.7, wz = m.z + Math.cos(m.yaw) * 1.7;
    await look(page, [wx + Math.sin(a) * 15, wz + Math.cos(a) * 15], 2.5, [m.x - Math.sin(m.yaw) * 2, m.surface + 2.2, m.z - Math.cos(m.yaw) * 2]);
    await page.waitForTimeout(4500);
    const i = await info(page);
    expect(i.reach).toBeGreaterThan(0);
    expect(i.shown.mills).toBeGreaterThan(0);
    await page.screenshot({ path: `docs/shots/liveops-riverworks-mill${k ? '-2' : ''}-956x440.png` });
  }
  await look(page, [0, 0], 2, [5, 0, 5], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-RIVERWORKS R2: a stepping-stone ford across a narrow river', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfRiverworks: SI }).__tfRiverworks.fords.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.fords.length).toBeGreaterThanOrEqual(2);
  const f = i0.fords.find((o) => o.river === 'quiet') ?? i0.fords[0]!;
  // from downstream (the frame's +x) and up, looking back across the line of stones from bank to bank
  const dx = Math.cos(f.yaw), dz = -Math.sin(f.yaw), cx = Math.sin(f.yaw), cz = Math.cos(f.yaw);
  await look(page, [f.x + dx * 9 + cx * 3, f.z + dz * 9 + cz * 3], 4, [f.x, f.surface + 0.2, f.z]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.fords).toBeGreaterThan(0);
  expect(i.shown.stones).toBeGreaterThan(4);
  await page.screenshot({ path: 'docs/shots/liveops-riverworks-ford-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-RIVERWORKS R3: a fish weir across a slow river', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfRiverworks: SI }).__tfRiverworks.weirs.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  const w = i0.weirs.find((o) => o.river === 'lake_outflow') ?? i0.weirs[0]!;
  // from downstream, high over the water, looking up the river at the V and its trap
  const dx = Math.cos(w.yaw), dz = -Math.sin(w.yaw), cx = Math.sin(w.yaw), cz = Math.cos(w.yaw);
  const ax = w.x + dx * w.width * 0.7, az = w.z + dz * w.width * 0.7;
  await look(page, [ax + dx * 11 + cx * 1.5, az + dz * 11 + cz * 1.5], 6, [ax - dx * 2.5, w.surface, az - dz * 2.5]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.weirs).toBeGreaterThan(0);
  expect(i.shown.panels).toBeGreaterThan(4);
  await page.screenshot({ path: 'docs/shots/liveops-riverworks-weir-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-RIVERWORKS: ?riverworks=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&riverworks=0');
  expect(await page.evaluate(() => (window as unknown as { __tfRiverworks?: unknown }).__tfRiverworks === undefined)).toBe(true);
  await browser.close();
});
