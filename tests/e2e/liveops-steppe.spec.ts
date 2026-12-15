import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-STEPPE at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): a
 * feather-grass stand on the dry plain at eye height, in a fresh wind; Low draws nothing; ?steppe=0 adds nothing.
 * SwiftShader: colours and shapes, not phone speed (the waves move: a still shows one moment of them).
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type EX = { kind: 'wormwood' | 'mound' | 'bush'; x: number; z: number; s: number };
type SI = { on: boolean; reach: number; clumps: number; farQuads: number; extras: Record<string, number>; find(x: number, z: number, r: number): { x: number; z: number; n: number } | null; near(x: number, z: number, r: number): EX[] };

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
    tf.state.wind = 0.8;
    const p = tf.state.player.position;
    p.x = (ex as number) + 18; p.z = (ez as number) + 18; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex as number, Math.max(tf.heightAt(ex as number, ez as number), ay as number - 1) + (u as number), ez as number], [ax as number, ay as number, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], at[2], quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const s = (window as unknown as { __tfSteppe: SI }).__tfSteppe;
  return { on: s.on, reach: s.reach, clumps: s.clumps, extras: s.extras };
});
const find = (page: import('@playwright/test').Page, x: number, z: number, r: number) =>
  page.evaluate(([a, b, c]) => (window as unknown as { __tfSteppe: SI }).__tfSteppe.find(a as number, b as number, c as number), [x, z, r] as const);

test('GFX-STEPPE S1: feather grass stands on the dry plain, bent by the wind', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  let best: { x: number; z: number; n: number } | null = null;
  for (const [x, z] of [[300, 200], [-200, 350], [450, -150], [250, -350]] as const) {
    const f = await find(page, x, z, 90);
    if (f && (!best || f.n > best.n)) best = f;
  }
  expect(best).not.toBeNull();
  expect(best!.n).toBeGreaterThan(20);
  const b = best!;
  const y = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [b.x, b.z] as const);
  // from the edge of the stand, at eye height, looking across it
  await look(page, [b.x - 9, b.z - 9], 1.6, [b.x + 6, y + 0.4, b.z + 6]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.on).toBe(true);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.clumps).toBeGreaterThan(100);
  await page.screenshot({ path: 'docs/shots/liveops-steppe-feather-grass-956x440.png' });
  // Low draws none
  await look(page, [b.x - 9, b.z - 9], 1.6, [b.x + 6, y + 0.4, b.z + 6], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

const near = (page: import('@playwright/test').Page, x: number, z: number, r: number) =>
  page.evaluate(([a, b, c]) => (window as unknown as { __tfSteppe: SI }).__tfSteppe.near(a as number, b as number, c as number), [x, z, r] as const);
const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-STEPPE S2: thorn-scrub islands, wormwood and a ground-squirrel colony', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all: EX[] = [];
  for (const [x, z] of [[300, 200], [-200, 350], [450, -150], [250, -350]] as const) all.push(...(await near(page, x, z, 220)));
  const by = (k: string) => all.filter((e) => e.kind === k);
  expect(by('bush').length).toBeGreaterThan(10);
  expect(by('mound').length).toBeGreaterThan(5);
  expect(by('wormwood').length).toBeGreaterThan(30);
  // the island with the most bushes round it
  const crowd = (e: EX, k: string) => all.filter((o) => o.kind === k && Math.hypot(o.x - e.x, o.z - e.z) < 12).length;
  const isle = [...by('bush')].sort((a, b) => crowd(b, 'bush') + crowd(b, 'wormwood') - crowd(a, 'bush') - crowd(a, 'wormwood'))[0]!;
  let y = await hAt(page, isle.x, isle.z);
  await look(page, [isle.x - 11, isle.z - 7], 1.7, [isle.x, y + 0.8, isle.z]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.extras.bush ?? 0).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-steppe-scrub-956x440.png' });
  const col = [...by('mound')].sort((a, b) => crowd(b, 'mound') - crowd(a, 'mound'))[0]!;
  y = await hAt(page, col.x, col.z);
  // low, from the burrow side of the mound
  await look(page, [col.x + 2.2, col.z + 4.5], 1.1, [col.x, y + 0.15, col.z]);
  await page.waitForTimeout(4000);
  expect((await info(page)).extras.mound ?? 0).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-steppe-squirrel-mound-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-STEPPE S3: the far grass sea over the plain', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  let best: { x: number; z: number; n: number } | null = null;
  for (const [x, z] of [[300, 200], [-200, 350], [450, -150], [250, -350]] as const) {
    const f = await find(page, x, z, 90);
    if (f && (!best || f.n > best.n)) best = f;
  }
  const b = best!;
  const y = await hAt(page, b.x, b.z);
  await look(page, [b.x, b.z], 4, [b.x + 120, y, b.z + 80]);
  await page.waitForFunction(() => (window as unknown as { __tfSteppe: SI }).__tfSteppe.farQuads > 0, null, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { __tfSteppe: SI }).__tfSteppe.farQuads)).toBeGreaterThan(3000);
  await look(page, [b.x, b.z], 4, [b.x + 120, y, b.z + 80]);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/shots/liveops-steppe-grass-sea-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-STEPPE: ?steppe=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&steppe=0');
  expect(await page.evaluate(() => (window as unknown as { __tfSteppe?: unknown }).__tfSteppe === undefined)).toBe(true);
  await browser.close();
});
