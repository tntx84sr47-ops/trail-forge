import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-WINDTHROW at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * a wind-thrown tree near the camp from the side (the trunk lying downwind, the root plate on end), then its root plate
 * from behind over the pit; Low draws nothing; ?windthrow=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type F = { kind: string; x: number; z: number; yaw: number; len: number; r: number; plate: number; age: number; snagH: number };
type WI = { on: boolean; reach: number; trees: number; shown: { trunk: number; plate: number; pit: number; snag: number; log: number }; near(x: number, z: number, r: number): F[] };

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
  // the forest loads its trees after the world: fallen giants wait for them
  await page.waitForFunction(() => ((window as unknown as { __tfWindthrow?: { trees: number; on: boolean } }).__tfWindthrow?.trees ?? 0) > 0 || !(window as unknown as { __tfWindthrow?: { on: boolean } }).__tfWindthrow?.on, null, { timeout: 60_000 });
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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfWindthrow: WI }).__tfWindthrow)) as Omit<WI, 'near'>);

test('GFX-WINDTHROW W1: a wind-thrown tree, its root plate on end over the pit', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const c = tf.state.player.position;
    const l = (window as unknown as { __tfWindthrow: WI }).__tfWindthrow.near(c.x, c.z, 260);
    return JSON.parse(JSON.stringify(l.sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z)))) as F[];
  });
  expect(all.length).toBeGreaterThan(3);
  // a big one: the longest of the ten nearest
  const f = all.filter((q) => q.kind === 'thrown').slice(0, 6).sort((a, b) => b.len - a.len)[0]!;
  console.log('[wt ' + JSON.stringify({ n: all.length, f }));
  const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
  const mid: [number, number] = [f.x + dx * f.len * 0.45, f.z + dz * f.len * 0.45];
  const gy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), mid);
  // from the side, 9 m off the middle of the trunk, a little toward the base
  await look(page, [mid[0] + dz * 9 - dx * 2, mid[1] - dx * 9 - dz * 2], 1.7, [mid[0] - dx * 1.5, gy + 0.6, mid[1] - dz * 1.5]);
  await page.waitForTimeout(4000);
  const s = await info(page);
  expect(s.reach).toBe(115);
  expect(s.shown.trunk).toBeGreaterThan(0);
  expect(s.shown.plate).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-windthrow-fallen-tree-956x440.png' });
  // the root plate from behind, over the pit
  const by = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [f.x, f.z] as const);
  await look(page, [f.x - dx * 4.5 + dz * 5, f.z - dz * 4.5 - dx * 5], 1.6, [f.x, by + f.plate * 0.5, f.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-windthrow-root-plate-956x440.png' });
  await look(page, [f.x - dx * 6, f.z - dz * 6], 1.6, [f.x, by + 1, f.z], 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&windthrow=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfWindthrow?: WI }).__tfWindthrow?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-WINDTHROW W2: a snapped tree over its broken top, an old log sunk in the moss', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const c = tf.state.player.position;
    const l = (window as unknown as { __tfWindthrow: WI }).__tfWindthrow.near(c.x, c.z, 320);
    return JSON.parse(JSON.stringify(l.sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z)))) as F[];
  });
  const snag = all.filter((q) => q.kind === 'snag').slice(0, 5).sort((a, b) => b.snagH - a.snagH)[0]!;
  const log = all.find((q) => q.kind === 'log')!;
  expect(snag).toBeTruthy();
  expect(log).toBeTruthy();
  const gy = (x: number, z: number) => page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);
  // the snag and its top: from the side, 8 m off, looking at the snag's middle
  let dx = Math.sin(snag.yaw), dz = Math.cos(snag.yaw);
  const sx = snag.x - dx * 0.9, sz = snag.z - dz * 0.9;
  await look(page, [sx + dz * 8 + dx * 3, sz - dx * 8 + dz * 3], 1.6, [sx + dx * 2, (await gy(sx, sz)) + snag.snagH * 0.45, sz + dz * 2]);
  await page.waitForTimeout(4000);
  const s = await info(page);
  expect(s.shown.snag).toBeGreaterThan(0);
  expect(s.shown.log).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-windthrow-snag-956x440.png' });
  // the old log: from 4 m off its middle, low
  dx = Math.sin(log.yaw); dz = Math.cos(log.yaw);
  const mx = log.x + dx * log.len * 0.5, mz = log.z + dz * log.len * 0.5;
  await look(page, [mx + dz * 4 - dx * 1.5, mz - dx * 4 - dz * 1.5], 1.3, [mx, (await gy(mx, mz)) + 0.2, mz]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-windthrow-old-log-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
