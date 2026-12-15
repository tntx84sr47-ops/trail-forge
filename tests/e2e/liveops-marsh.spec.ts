import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-MARSH at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): the
 * marsh by the water with its pools and sedge from its edge, then the sedge close up; Low draws nothing; ?marsh=0 adds
 * nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Cell = { x: number; z: number; wet: number };
type Pool = { x: number; z: number; r: number };
type Bloom = { kind: string; x: number; z: number; h: number };
type MI = { on: boolean; reach: number; cells: Cell[]; pools: Pool[]; blooms: Bloom[]; tussocks: number; shown: { tussock: number; ground: number; pool: number; cotton: number; marigold: number; deadwood: number } };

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
  // the forest loads its trees after the world: pools under a tree are dropped then (the windthrow layer counts the trees)
  await page.waitForFunction(() => ((window as unknown as { __tfWindthrow?: { trees: number } }).__tfWindthrow?.trees ?? 0) > 0, null, { timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(500);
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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMarsh: MI }).__tfMarsh)) as MI);

test('GFX-MARSH M1: sedge tussocks, dark pools and wet moss on the low ground by the water', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.cells.length).toBeGreaterThan(150);
  expect(all.pools.length).toBeGreaterThan(5);
  expect(all.tussocks).toBeGreaterThan(200);
  // the richest spot: the pool with the most marsh cells within 14 m
  const score = (p: Pool) => all.cells.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 14).length;
  const p = [...all.pools].sort((a, b) => score(b) - score(a))[0]!;
  // from the side with the fewest marsh cells (its edge), 11 m out, looking at the pool
  let best = 0, bestN = 1e9;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const n = all.cells.filter((c) => Math.hypot(c.x - (p.x + Math.sin(a) * 11), c.z - (p.z + Math.cos(a) * 11)) < 5).length;
    if (n < bestN) { bestN = n; best = a; }
  }
  const gy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [p.x, p.z] as const);
  await look(page, [p.x + Math.sin(best) * 11, p.z + Math.cos(best) * 11], 2.2, [p.x, gy, p.z]);
  await page.waitForTimeout(4000);
  const s = await info(page);
  expect(s.reach).toBe(110);
  expect(s.shown.pool).toBeGreaterThan(0);
  expect(s.shown.tussock).toBeGreaterThan(20);
  await page.screenshot({ path: 'docs/shots/liveops-marsh-pools-956x440.png' });
  // the sedge close up: 4 m off a wet cell near the pool, low
  const c = all.cells.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 4).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!;
  const cy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [c.x, c.z] as const);
  await look(page, [c.x + Math.sin(best) * 4, c.z + Math.cos(best) * 4], 1.2, [c.x, cy + 0.3, c.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-marsh-sedge-956x440.png' });
  await look(page, [p.x + 10, p.z + 10], 2, [p.x, gy, p.z], 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&marsh=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfMarsh?: MI }).__tfMarsh?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-MARSH M2: cotton grass and marigolds round a pool, a dead trunk in the wet', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  // the pool with the most cotton grass and marigolds within 8 m
  const score = (p: Pool) => all.blooms.filter((b) => b.kind !== 'deadwood' && Math.hypot(b.x - p.x, b.z - p.z) < 8).length;
  const p = [...all.pools].sort((a, b) => score(b) - score(a))[0]!;
  const gy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [p.x, p.z] as const);
  await look(page, [p.x + 5.5, p.z + 3], 1.3, [p.x, gy + 0.2, p.z]);
  await page.waitForTimeout(4000);
  const s = await info(page);
  expect(s.shown.cotton + s.shown.marigold).toBeGreaterThan(3);
  await page.screenshot({ path: 'docs/shots/liveops-marsh-cotton-marigold-956x440.png' });
  const d = all.blooms.find((b) => b.kind === 'deadwood')!;
  const dy = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [d.x, d.z] as const);
  await look(page, [d.x + 9, d.z + 5], 1.8, [d.x, dy + d.h * 0.4, d.z]);
  await page.waitForTimeout(3000);
  expect((await info(page)).shown.deadwood).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-marsh-deadwood-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
