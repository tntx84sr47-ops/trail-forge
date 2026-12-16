import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-PONDS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * P1 a village pond (still water mirroring the sky, reeds, lily pads, ducks), from its gap and from across it at
 * evening; P2 a stock pond with its dam; Low draws nothing; ?ponds=0 adds nothing. SwiftShader: colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MO = { kind: string; x: number; z: number; yaw: number; r: number; level: number };
type SI = { on: boolean; reach: number; ponds: MO[]; shown: { ponds: number; reeds: number; pads: number; ducks: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfPonds: SI }).__tfPonds)) as SI);

const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

/** Looks at pond m from `dist` m off at `off` rad from its gap (+z), `up` m above the water, aiming at its middle. */
async function view(page: import('@playwright/test').Page, m: MO, off: number, dist: number, up: number, name: string, tod = 0.42) {
  const a = m.yaw + off;
  await look(page, [m.x + Math.sin(a) * dist, m.z + Math.cos(a) * dist], up, [m.x, m.level + 0.3, m.z]);
  await page.evaluate((t) => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = t; }, tod);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.ponds).toBeGreaterThan(0);
  await page.screenshot({ path: `docs/shots/liveops-ponds-${name}-956x440.png` });
  return i;
}

test('GFX-PONDS P1–P2: a village pond and a stock pond', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfPonds: SI }).__tfPonds.ponds.length > 0, null, { timeout: 90_000 });
  const all = (await info(page)).ponds;
  const vp = all.filter((q) => q.kind === 'village').sort((a, b) => b.r - a.r)[0]!, sp = all.find((q) => q.kind === 'stock');
  expect(vp).toBeTruthy();
  let i = await view(page, vp, 0, vp.r + 7, 1.7, 'village');
  expect(i.shown.reeds).toBeGreaterThan(4);
  expect(i.shown.ducks).toBeGreaterThan(0);
  expect(i.shown.pads).toBeGreaterThan(0);
  await view(page, vp, 1.2, vp.r + 3, 7, 'village-above');
  await view(page, vp, 2.6, vp.r + 9, 2.6, 'village-evening', 0.7);
  if (sp) {
    i = await view(page, sp, Math.PI, sp.r + 8, 2.4, 'stock');
    expect(i.shown.ponds).toBeGreaterThan(0);
  }
  await look(page, [0, 0], 2, [5, 0, 5], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-PONDS: ?ponds=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&ponds=0');
  expect(await page.evaluate(() => (window as unknown as { __tfPonds?: unknown }).__tfPonds === undefined)).toBe(true);
  await browser.close();
});
