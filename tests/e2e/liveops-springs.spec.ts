import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-SPRINGS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): a
 * hillside spring — its pool, ring stones, moss and the rill running away downhill; Low draws nothing; ?springs=0 adds
 * nothing. SwiftShader: colours and shapes, not phone speed (the flow glints move: a still shows one moment).
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SP = { x: number; z: number; r: number; rill: { x: number; z: number; w: number }[]; end: string };
type SI = { on: boolean; view: number; built: boolean; springs: SP[]; stones: number; marigolds: number; ferns: number };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfSprings: SI }).__tfSprings)) as SI);
const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-SPRINGS S1: a hillside spring, its pool and its rill', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await page.waitForFunction(() => (window as unknown as { __tfSprings: SI }).__tfSprings.built, null, { timeout: 90_000 });
  const i = await info(page);
  expect(i.springs.length).toBeGreaterThan(15);
  expect(i.stones).toBeGreaterThan(i.springs.length * 4);
  // the nearest spring to the camp with a rill of at least 20 m
  const s = [...i.springs].filter((q) => q.rill.length > 16).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const p = s.rill[Math.min(s.rill.length - 1, 3)]!;
  const tx = p.x - s.x, tz = p.z - s.z, l = Math.hypot(tx, tz) || 1;
  const y = await hAt(page, s.x, s.z);
  // from below and beside the rill, looking up at the pool
  await look(page, [p.x + (tx / l) * 1.5 + (tz / l) * 1.8, p.z + (tz / l) * 1.5 - (tx / l) * 1.8], 1.9, [s.x, y - 0.3, s.z]);
  await page.waitForTimeout(4000);
  expect((await info(page)).view).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-springs-pool-956x440.png' });
  await look(page, [p.x, p.z], 1.7, [s.x, y, s.z], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).view).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-SPRINGS S2: marigolds and ferns round a spring', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await page.waitForFunction(() => (window as unknown as { __tfSprings: SI }).__tfSprings.built, null, { timeout: 90_000 });
  const i = await info(page);
  expect(i.marigolds).toBeGreaterThan(i.springs.length * 2);
  expect(i.ferns).toBeGreaterThan(i.springs.length);
  const s = [...i.springs].filter((q) => q.rill.length > 8).sort((a, b) => Math.hypot(a.x - 300, a.z - 200) - Math.hypot(b.x - 300, b.z - 200))[0]!;
  const p = s.rill[2]!;
  const tx = p.x - s.x, tz = p.z - s.z, l = Math.hypot(tx, tz) || 1;
  const y = await hAt(page, s.x, s.z);
  // close, from the rill's side, looking across the pool to the fern bank
  await look(page, [s.x + (tx / l) * 3 + (tz / l) * 1.2, s.z + (tz / l) * 3 - (tx / l) * 1.2], 1.4, [s.x - (tx / l) * 1.5, y - 0.2, s.z - (tz / l) * 1.5]);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/shots/liveops-springs-plants-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-SPRINGS: ?springs=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&springs=0');
  expect(await page.evaluate(() => (window as unknown as { __tfSprings?: unknown }).__tfSprings === undefined)).toBe(true);
  await browser.close();
});
