import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-BURNS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): an
 * old fire scar in the woods — charred ground, black snags, fireweed and young birches; Low draws nothing; ?burns=0 adds
 * nothing. SwiftShader: colours and shapes, not phone speed (the plants sway: a still shows one moment).
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BI = { kind: string; x: number; z: number };
type BU = { x: number; z: number; r: number; age: number; items: BI[] };
type SI = { on: boolean; reach: number; trees: number; shown: { burns: number; snag: number; fireweed: number; sapling: number; log: number; stump: number }; near(x: number, z: number, r: number): BU[] };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfBurns: SI }).__tfBurns)) as SI);

const near = (page: import('@playwright/test').Page, x: number, z: number, r: number) =>
  page.evaluate(([a, b, c]) => JSON.parse(JSON.stringify((window as unknown as { __tfBurns: SI }).__tfBurns.near(a as number, b as number, c as number))) as BU[], [x, z, r] as const);
const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-BURNS B1: an old fire scar in the woods', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForTimeout(2000);
  const all = await near(page, 0, 0, 1000);
  expect((await info(page)).trees).toBeGreaterThan(100);
  expect(all.length).toBeGreaterThan(5);
  // the burn nearest the camp with a good stand of fireweed
  const b = [...all].filter((q) => q.items.filter((it) => it.kind === 'fireweed').length > 30).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0]!;
  const y = await hAt(page, b.x, b.z);
  // from just outside its edge, looking across the scar
  const a = 0.7;
  await look(page, [b.x + Math.sin(a) * (b.r + 6), b.z + Math.cos(a) * (b.r + 6)], 2.2, [b.x - Math.sin(a) * b.r * 0.4, y + 1.2, b.z - Math.cos(a) * b.r * 0.4]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.burns).toBeGreaterThan(0);
  expect(i.shown.snag).toBeGreaterThan(2);
  expect(i.shown.fireweed).toBeGreaterThan(20);
  expect(i.shown.sapling).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-burns-scar-956x440.png' });
  // from above the wood's edge: the dark patch in the trees
  await look(page, [b.x + Math.sin(a) * (b.r + 30), b.z + Math.cos(a) * (b.r + 30)], 22, [b.x, y, b.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-burns-above-956x440.png' });
  await look(page, [b.x, b.z], 2, [b.x + 5, y, b.z], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-BURNS B2: fire-felled logs and burnt-out stumps', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForTimeout(2000);
  const all = await near(page, 0, 0, 1000);
  // a burn with logs, near the camp
  const b = [...all].filter((q) => q.items.filter((it) => it.kind === 'log').length >= 3).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0]!;
  const lg = b.items.find((it) => it.kind === 'log')!;
  const y = await hAt(page, lg.x, lg.z);
  // low, a few metres from the first log, looking along the scar past it
  const a = Math.atan2(lg.x - b.x, lg.z - b.z) + 0.4;
  await look(page, [lg.x + Math.sin(a) * 6, lg.z + Math.cos(a) * 6], 1.5, [lg.x - Math.sin(a) * 4, y + 0.2, lg.z - Math.cos(a) * 4]);
  await page.waitForTimeout(4000);
  const i = await info(page);
  expect(i.shown.log).toBeGreaterThan(2);
  expect(i.shown.stump).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-burns-logs-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-BURNS: ?burns=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&burns=0');
  expect(await page.evaluate(() => (window as unknown as { __tfBurns?: unknown }).__tfBurns === undefined)).toBe(true);
  await browser.close();
});
