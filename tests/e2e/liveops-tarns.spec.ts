import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-TARNS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * T1 the biggest mountain tarn (dark water mirroring the sky, gravel and scree shore, boulders, the outlet's lip) from
 * its outlet, from above and at evening; T2 the boggiest tarn's margin (sedge tussocks, cotton grass) and the ducks out
 * on a big one; T3 the biggest tarn at sunrise with GFX-MIST's sheet lying on it; ?tarns=0 adds nothing. SwiftShader:
 * colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MO = { x: number; z: number; yaw: number; r: number; level: number; depth: number };
type SI = { on: boolean; reach: number; trees: number; tarns: MO[]; bog: number[]; shown: { tarns: number; tussocks: number; cotton: number; ducks: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfTarns: SI }).__tfTarns)) as SI);

const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

/** Looks at tarn m from `dist` m off at `off` rad from its outlet (+z), `up` m above the water, aiming at its middle. */
async function view(page: import('@playwright/test').Page, m: MO, off: number, dist: number, up: number, name: string, tod = 0.42) {
  const a = m.yaw + off;
  await look(page, [m.x + Math.sin(a) * dist, m.z + Math.cos(a) * dist], up, [m.x, m.level + 0.3, m.z]);
  await page.evaluate((t) => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = t; }, tod);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.tarns).toBeGreaterThan(0);
  await page.screenshot({ path: `docs/shots/liveops-tarns-${name}-956x440.png` });
  return i;
}

test('GFX-TARNS T1: a mountain tarn in a high hollow', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => ((window as unknown as { __tfTarns?: SI }).__tfTarns?.tarns.length ?? 0) > 0, null, { timeout: 120_000 });
  const all = (await info(page)).tarns;
  console.log(`tarns ${all.length}: ${all.map((t) => `${t.x.toFixed(0)},${t.z.toFixed(0)} y${t.level.toFixed(0)} r${t.r.toFixed(1)}`).join(' | ')}`);
  const t = [...all].sort((a, b) => b.r - a.r)[0]!;
  expect(t.level).toBeGreaterThan(40);
  await view(page, t, 0, t.r + 9, 2.2, 'outlet');
  await view(page, t, 2.4, t.r + 6, 14, 'above');
  await view(page, t, 3.6, t.r + 12, 3, 'evening', 0.7);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-TARNS T2: the boggy margin and the ducks', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => ((window as unknown as { __tfTarns?: SI }).__tfTarns?.tarns.length ?? 0) > 0, null, { timeout: 120_000 });
  const inf = await info(page);
  console.log(`bog per tarn: ${inf.bog.join(', ')}`);
  const k = inf.bog.indexOf(Math.max(...inf.bog));
  expect(inf.bog[k]).toBeGreaterThan(0);
  const t = inf.tarns[k]!;
  let i = await view(page, t, 1.9, t.r + 8, 2.4, 'bog');
  expect(i.shown.tussocks + i.shown.cotton).toBeGreaterThan(0);
  const big = [...inf.tarns].sort((a, b) => b.r - a.r)[0]!;
  if (big.r >= 9) {
    i = await view(page, big, 0.8, big.r * 0.7, 3.2, 'ducks');
    expect(i.shown.ducks).toBe(2);
  }
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-TARNS T3: mist on a tarn at sunrise', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => ((window as unknown as { __tfTarns?: SI }).__tfTarns?.tarns.length ?? 0) > 0, null, { timeout: 120_000 });
  const t = [...(await info(page)).tarns].sort((a, b) => b.r - a.r)[0]!;
  type MI = { level: number; shown: number; all: { x: number; z: number; y: number }[] };
  const sheets = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMist: MI }).__tfMist.all)) as MI['all']);
  expect(sheets.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < 0.01 && Math.abs(q.y - t.level) < 0.01)).toBe(true);
  await view(page, t, 0.6, t.r + 14, 2.6, 'dawn-mist', 0.27);
  const m = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMist: MI }).__tfMist)) as MI);
  console.log(`mist level ${m.level.toFixed(2)} shown ${m.shown}`);
  expect(m.shown).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-TARNS: ?tarns=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&tarns=0');
  expect(await page.evaluate(() => (window as unknown as { __tfTarns?: unknown }).__tfTarns === undefined)).toBe(true);
  await browser.close();
});
