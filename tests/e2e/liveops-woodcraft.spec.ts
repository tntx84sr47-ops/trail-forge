import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-WOODCRAFT at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): a
 * charcoal hearth in a clearing out of a village — the smoking earth kiln, the black hearth ring, the cordwood stack and
 * the bark hut; Low draws nothing; ?woodcraft=0 adds nothing. SwiftShader: colours and shapes (the smoke moves).
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HE = { village: string; x: number; z: number; yaw: number; burning: boolean };
type CU = { village: string; x: number; z: number; yaw: number; stumps: { x: number; z: number }[] };
type YA = { village: string; x: number; z: number; yaw: number };
type WA = { village: string; x: number; z: number; yaw: number; surface: number; bank: number };
type SI = { on: boolean; reach: number; trees: number; hearths: HE[]; cuttings: CU[]; yards: YA[]; washes: WA[]; shores: WA[]; shown: { hearths: number; smoke: number; cuttings: number; stumps: number; yards: number; bees: number; washes: number; clothes: number; shores: number; glow: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft)) as SI);

const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-WOODCRAFT W1: a charcoal hearth out of a village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.hearths.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  expect(i0.trees).toBeGreaterThan(100);
  const q = [...i0.hearths].filter((h) => h.burning).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const y = await hAt(page, q.x, q.z);
  // from the side away from the hut and stack, a little up, looking across the kiln
  const a = q.yaw + 2.6;
  await look(page, [q.x + Math.sin(a) * 13, q.z + Math.cos(a) * 13], 3, [q.x, y + 1.2, q.z]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.hearths).toBeGreaterThan(0);
  expect(i.shown.smoke).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-hearth-956x440.png' });
  await look(page, [q.x, q.z], 2, [q.x + 5, y, q.z], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT W2: a woodcutters\' clearing', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.cuttings.length > 0, null, { timeout: 60_000 });
  const i0 = await info(page);
  const q = [...i0.cuttings].sort((a, b) => b.stumps.length - a.stumps.length || Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const y = await hAt(page, q.x, q.z);
  // from the village side, a little up, looking into the clearing
  const a = q.yaw + Math.PI + 0.5;
  await look(page, [q.x + Math.sin(a) * 9, q.z + Math.cos(a) * 9], 2.6, [q.x, y + 0.4, q.z]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.shown.cuttings).toBeGreaterThan(0);
  expect(i.shown.stumps).toBeGreaterThan(1);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-cutting-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT W3: a bee yard by a village', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.yards.length > 0, null, { timeout: 60_000 });
  const q = [...(await info(page)).yards].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const y = await hAt(page, q.x, q.z);
  // in front of the hives, a little to the side, looking back at them
  const a = q.yaw + 0.45;
  await look(page, [q.x + Math.sin(a) * 5.5, q.z + Math.cos(a) * 5.5], 1.6, [q.x, y + 0.7, q.z]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.shown.yards).toBeGreaterThan(0);
  expect(i.shown.bees).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-bees-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT W4: a washing place on the river', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.washes.length > 0, null, { timeout: 60_000 });
  const q = [...(await info(page)).washes].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  // from out over the water, a little to the side, looking back at the landing and the washing line on the bank
  const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
  await look(page, [q.x + fx * 7.5 + fz * 2.5, q.z + fz * 7.5 - fx * 2.5], 1.6, [q.x - fx * 1.8, q.bank + 0.9, q.z - fz * 1.8]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.shown.washes).toBeGreaterThan(0);
  expect(i.shown.clothes).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-washing-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT W5: the fishers\' shore on the lake', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.shores.length > 0, null, { timeout: 60_000 });
  const q = (await info(page)).shores[0]!;
  const y = await hAt(page, q.x, q.z);
  // from the water's edge, a little along the shore, looking inland at the boat, the nets and the fish
  const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
  await look(page, [q.x - fx * 6 + fz * 3, q.z - fz * 6 - fx * 3], 1.8, [q.x + fx * 1.5, y + 0.6, q.z + fz * 1.5]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.shown.shores).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-fishers-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT W6: a kiln glowing at night', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfWoodcraft: SI }).__tfWoodcraft.hearths.length > 0, null, { timeout: 60_000 });
  const q = [...(await info(page)).hearths].filter((h) => h.burning).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const y = await hAt(page, q.x, q.z);
  const a = q.yaw + 2.6;
  await look(page, [q.x + Math.sin(a) * 9, q.z + Math.cos(a) * 9], 2.2, [q.x, y + 1, q.z]);
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.95; });
  await page.waitForTimeout(5000);
  const i = await info(page);
  expect(i.shown.glow).toBeGreaterThan(5);
  await page.screenshot({ path: 'docs/shots/liveops-woodcraft-kiln-night-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-WOODCRAFT: ?woodcraft=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&woodcraft=0');
  expect(await page.evaluate(() => (window as unknown as { __tfWoodcraft?: unknown }).__tfWoodcraft === undefined)).toBe(true);
  await browser.close();
});
