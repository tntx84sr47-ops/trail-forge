import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-SHIELINGS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * S1 a shieling up the hill from a village — the dry-stone hut with its turf roof, the peat stack, the round pen, the
 * smoke; S2 a peat cutting with its rickles; S3 the waymark cairns up from the village; Low draws nothing; ?shielings=0 adds nothing. SwiftShader: colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SH = { village: string; x: number; z: number; yaw: number; y: number; tint: number };
type BK = { shieling: string; x: number; z: number; yaw: number; len: number };
type CA = { shieling: string; x: number; z: number };
type SI = { on: boolean; reach: number; shielings: SH[]; banks: BK[]; cairns: CA[]; shown: { huts: number; peat: number; pens: number; smoke: number; banks: number; rickles: number; cairns: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfShielings: SI }).__tfShielings)) as SI);



test('GFX-SHIELINGS S1: a summer hut on the high pasture', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfShielings: SI }).__tfShielings.shielings.length > 0, null, { timeout: 90_000 });
  const i0 = await info(page);
  expect(i0.shielings.length).toBeGreaterThanOrEqual(2);
  for (const [k, s] of i0.shielings.slice(0, 2).entries()) {
    // from down the slope in front of the door, a little to the side, looking up at the hut and its pen
    const a = s.yaw - 0.5;
    await look(page, [s.x + Math.sin(a) * 15 + Math.cos(s.yaw) * 2, s.z + Math.cos(a) * 15 - Math.sin(s.yaw) * 2], 2.2, [s.x + Math.cos(s.yaw) * 2.5, s.y + 1.2, s.z - Math.sin(s.yaw) * 2.5]);
    await page.waitForTimeout(4500);
    const i = await info(page);
    expect(i.reach).toBeGreaterThan(0);
    expect(i.shown.huts).toBeGreaterThan(0);
    expect(i.shown.pens).toBeGreaterThan(6);
    await page.screenshot({ path: `docs/shots/liveops-shielings-hut${k ? '-2' : ''}-956x440.png` });
  }
  await look(page, [0, 0], 2, [5, 0, 5], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-SHIELINGS S2–S3: a peat cutting by a shieling and the cairns up to it', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfShielings: SI }).__tfShielings.banks.length > 0, null, { timeout: 90_000 });
  const i0 = await info(page);
  expect(i0.cairns.length).toBeGreaterThan(4);
  const b = [...i0.banks].sort((p, q) => q.len - p.len)[0]!;
  // in front of the face, over the cut floor, a little to one side and up: the dark face, the floor, the rickles behind
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), xx = Math.cos(b.yaw), xz = -Math.sin(b.yaw);
  const y0 = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [b.x, b.z]);
  await look(page, [b.x - fx * 5.5 + xx * 2.5, b.z - fz * 5.5 + xz * 2.5], 1.9, [b.x + fx * 0.5, y0 + 0.2, b.z + fz * 0.5]);
  await page.waitForTimeout(4500);
  let i = await info(page);
  expect(i.shown.banks).toBeGreaterThan(0);
  expect(i.shown.rickles).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-shielings-peat-956x440.png' });
  // the cairns: from behind one, looking on up the line toward the shieling
  const s = i0.shielings[0]!;
  const line = i0.cairns.filter((c) => c.shieling === s.village);
  // high on the line (out of the tall meadow grass): from just below one cairn, up past it toward the next
  const k = Math.max(0, line.length - 2), c = line[k]!, n = line[Math.min(k + 1, line.length - 1)]!;
  const L = Math.hypot(s.x - c.x, s.z - c.z) || 1, ux = (s.x - c.x) / L, uz = (s.z - c.z) / L;
  const yc = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [c.x, c.z]);
  void n;
  await look(page, [c.x - ux * 6 + uz * 1.5, c.z - uz * 6 - ux * 1.5], 1.8, [c.x + ux * 4, yc + 0.9, c.z + uz * 4]);
  await page.waitForTimeout(4500);
  i = await info(page);
  expect(i.shown.cairns).toBeGreaterThan(1);
  await page.screenshot({ path: 'docs/shots/liveops-shielings-cairns-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-SHIELINGS: ?shielings=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&shielings=0');
  expect(await page.evaluate(() => (window as unknown as { __tfShielings?: unknown }).__tfShielings === undefined)).toBe(true);
  await browser.close();
});
