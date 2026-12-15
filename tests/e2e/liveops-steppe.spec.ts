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
type SI = { on: boolean; reach: number; clumps: number; find(x: number, z: number, r: number): { x: number; z: number; n: number } | null };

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
  return { on: s.on, reach: s.reach, clumps: s.clumps };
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

test('GFX-STEPPE: ?steppe=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&steppe=0');
  expect(await page.evaluate(() => (window as unknown as { __tfSteppe?: unknown }).__tfSteppe === undefined)).toBe(true);
  await browser.close();
});
