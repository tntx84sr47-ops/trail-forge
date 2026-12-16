import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-QUARRY at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): a stone
 * quarry worked into a slope by a village — the stepped face of fresh stone, the dusty floor, the spoil heap, the
 * block stack, the sledge and the shear legs; Low draws nothing; ?quarry=0 adds nothing.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type QU = { village: string; x: number; z: number; yaw: number; faceH: number; burning: boolean };
type SI = { on: boolean; reach: number; trees: number; quarries: QU[]; shown: { quarries: number; faceTris: number; spoil: number; stacks: number; sledges: number; legs: number; kilns: number; smoke: number; glow: number; walls: number; gates: number; heaps: number; folds: number }; folds: { village: string; x: number; z: number; yaw: number }[]; walls: { pieces: { x: number; z: number; yaw: number }[]; gates: { x: number; z: number; yaw: number }[]; heaps: unknown[] } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfQuarry: SI }).__tfQuarry)) as SI);


const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-QUARRY Q1: a stone quarry in the hills by a village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfQuarry: SI }).__tfQuarry.quarries.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.trees).toBeGreaterThan(100);
  const q = i0.quarries[0]!;
  const y = await hAt(page, q.x, q.z);
  // from down the floor, a little to one side, looking at the face (the frame's +z is up the slope into the face)
  const a = q.yaw + Math.PI + 0.45;
  await look(page, [q.x + Math.sin(a) * 19, q.z + Math.cos(a) * 19], 2.5, [q.x + Math.sin(q.yaw) * 2, y + 2.2, q.z + Math.cos(q.yaw) * 2]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.quarries).toBeGreaterThan(0);
  expect(i.shown.faceTris).toBeGreaterThan(200);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-cut-956x440.png' });
  // from the side and above, looking down across the face, its benches and the floor with its props
  const b = q.yaw - Math.PI / 2 - 0.5;
  await look(page, [q.x + Math.sin(b) * 20, q.z + Math.cos(b) * 20], 10, [q.x - Math.sin(q.yaw) * 2, y + 1, q.z - Math.cos(q.yaw) * 2]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-above-956x440.png' });
  await look(page, [q.x, q.z], 2, [q.x + 5, y, q.z], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-QUARRY Q2: the lime kiln beside the face, by day and firing at night', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfQuarry: SI }).__tfQuarry.quarries.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  const q = i0.quarries.find((o) => o.burning)!;
  expect(q).toBeTruthy();
  // the kiln stands at (−11.8, −1.2) of the frame (x along the face, +z up into it): look at it from down the floor
  const kx = q.x - 11.8 * Math.cos(q.yaw) - 1.2 * Math.sin(q.yaw), kz = q.z + 11.8 * Math.sin(q.yaw) - 1.2 * Math.cos(q.yaw);
  const y = await hAt(page, kx, kz);
  const a = q.yaw + Math.PI - 0.35;
  await look(page, [kx + Math.sin(a) * 13, kz + Math.cos(a) * 13], 1.5, [kx, y + 2, kz]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.kilns).toBeGreaterThan(0);
  expect(i.shown.smoke).toBeGreaterThan(0);
  expect(i.shown.glow).toBeGreaterThan(1);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-kiln-956x440.png' });
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.93; });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-kiln-night-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-QUARRY Q3: dry-stone walls round the Meadow fields, a gate toward the village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfQuarry: SI }).__tfQuarry.walls.pieces.length > 100, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.walls.gates.length).toBeGreaterThan(4);
  // the gate nearest the Meadow village (−290, 155), seen from outside the field along the wall
  const g = [...i0.walls.gates].sort((a, b) => Math.hypot(a.x + 290, a.z - 155) - Math.hypot(b.x + 290, b.z - 155))[0]!;
  const y = await hAt(page, g.x, g.z);
  const out = g.yaw - Math.PI / 2 + 0.5;
  await look(page, [g.x + Math.sin(out) * 9, g.z + Math.cos(out) * 9], 2.2, [g.x, y + 0.6, g.z]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.walls).toBeGreaterThan(50);
  expect(i.shown.gates).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-walls-956x440.png' });
  // from above: the patchwork of walled fields
  await look(page, [g.x + Math.sin(out) * 40, g.z + Math.cos(out) * 40], 26, [g.x - Math.sin(out) * 20, y, g.z - Math.cos(out) * 20]);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-walls-above-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-QUARRY Q4: a round dry-stone sheep fold by a village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfQuarry: SI }).__tfQuarry.folds.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.folds.length).toBeGreaterThanOrEqual(3);
  const f = i0.folds[0]!;
  const y = await hAt(page, f.x, f.z);
  // from the village side, a little up, looking in through the gateway
  const a = f.yaw + 0.35;
  await look(page, [f.x + Math.sin(a) * 15, f.z + Math.cos(a) * 15], 4, [f.x, y, f.z]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.shown.folds).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-quarry-fold-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-QUARRY: ?quarry=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&quarry=0');
  expect(await page.evaluate(() => (window as unknown as { __tfQuarry?: unknown }).__tfQuarry === undefined)).toBe(true);
  await browser.close();
});
