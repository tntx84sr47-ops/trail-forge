import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-MIST at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): the lake
 * from its shore at sunrise (mist on the water), the same view at noon (none), a river at dawn, and the lake in fog
 * weather; Low draws nothing; ?mist=0 adds nothing. SwiftShader: colours and shapes, not phone speed or the drift.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type S = { x: number; z: number; y: number; r: number; phase: number; kind: string };
type MI = { on: boolean; reach: number; level: number; low: number; cap: number; sheets: number; shown: number; hidden: boolean; all: S[] };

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

/** Camera at `eye` (x, z; `up` m above the ground) looking at (tx, tz) just above the water level `wy`. */
const look = (page: import('@playwright/test').Page, eye: [number, number], tgt: [number, number], wy: number, t: number, weather: string, quality = 'high', up = 2) =>
  page.evaluate(([ex, ez, tx, tz, y, td, w, q, u]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = td;
    tf.state.weather = w;
    const p = tf.state.player.position;
    p.x = (ex as number) - ((tx as number) - (ex as number)) * 0.3; p.z = (ez as number) - ((tz as number) - (ez as number)) * 0.3; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex as number, Math.max(tf.heightAt(ex as number, ez as number), y as number) + (u as number), ez as number], [tx as number, (y as number) + 1.5, tz as number]);
  }, [eye[0], eye[1], tgt[0], tgt[1], wy, t, weather, quality, up] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const m = (window as unknown as { __tfMist: MI }).__tfMist;
  return { on: m.on, reach: m.reach, level: m.level, low: m.low, cap: m.cap, sheets: m.sheets, shown: m.shown };
});

test('GFX-MIST M1: mist on the lake and the rivers at dawn, none at noon, thick in fog', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMist: MI }).__tfMist.all)) as S[]);
  expect(all.length).toBeGreaterThan(60);
  // the lake: the sheets at its level; its centre is their mean, the shore beyond the farthest one
  const lv = all.reduce((m, s) => (all.filter((q) => Math.abs(q.y - s.y) < 0.01).length > all.filter((q) => Math.abs(q.y - m) < 0.01).length ? s.y : m), all[0]!.y);
  const lake = all.filter((s) => Math.abs(s.y - lv) < 0.01 && s.r > 14);
  expect(lake.length).toBeGreaterThan(8);
  const cx = lake.reduce((a, s) => a + s.x, 0) / lake.length, cz = lake.reduce((a, s) => a + s.z, 0) / lake.length;
  const far = [...lake].sort((a, b) => Math.hypot(b.x - cx, b.z - cz) - Math.hypot(a.x - cx, a.z - cz))[0]!;
  const k = (Math.hypot(far.x - cx, far.z - cz) + 22) / Math.hypot(far.x - cx, far.z - cz);
  const eye: [number, number] = [cx + (far.x - cx) * k, cz + (far.z - cz) * k];
  await look(page, eye, [cx, cz], lv, 0.27, 'clear');
  await page.waitForTimeout(4000);
  const dawn = await info(page);
  expect(dawn.reach).toBe(360);
  expect(dawn.level).toBeGreaterThan(0.3);
  expect(dawn.shown).toBeGreaterThan(5);
  await page.screenshot({ path: 'docs/shots/liveops-mist-lake-dawn-956x440.png' });
  await look(page, eye, [cx, cz], lv, 0.5, 'clear');
  await page.waitForTimeout(1500);
  expect((await info(page)).level).toBeLessThan(0.02);
  await page.screenshot({ path: 'docs/shots/liveops-mist-lake-noon-956x440.png' });
  await look(page, eye, [cx, cz], lv, 0.45, 'fog');
  await page.waitForTimeout(2500);
  expect((await info(page)).level).toBeGreaterThan(0.6);
  await page.screenshot({ path: 'docs/shots/liveops-mist-lake-fog-956x440.png' });
  // a river at dawn: a quiet stretch (lowest water among the river sheets), looking along it from its bank
  const river = all.filter((s) => s.r < 15);
  const rv = river[Math.floor(river.length * 0.8)]!;
  const nx = river.find((s) => Math.hypot(s.x - rv.x, s.z - rv.z) > 30 && Math.hypot(s.x - rv.x, s.z - rv.z) < 60) ?? river[0]!;
  await look(page, [rv.x + (rv.x - nx.x) * 0.5 + 6, rv.z + (rv.z - nx.z) * 0.5 + 6], [nx.x, nx.z], rv.y, 0.27, 'clear', 'high', 2.5);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-mist-river-dawn-956x440.png' });
  await look(page, eye, [cx, cz], lv, 0.27, 'clear', 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&mist=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfMist?: MI }).__tfMist?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-MIST M2: mist pooled in a hollow at dawn, the cloud cap on the Ridge in rain', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMist: MI }).__tfMist.all)) as S[]);
  const lows = all.filter((s) => s.kind === 'low');
  const caps = all.filter((s) => s.kind === 'cap');
  expect(lows.length).toBeGreaterThan(20);
  expect(caps.length).toBeGreaterThan(20);
  // the deepest (widest) hollow, from 45 m off and 6 m up
  const h = [...lows].sort((a, b) => b.r - a.r)[0]!;
  await look(page, [h.x + 32, h.z + 32], [h.x, h.z], h.y, 0.27, 'clear', 'high', 6);
  await page.waitForTimeout(4000);
  const s1 = await info(page);
  expect(s1.low).toBeGreaterThan(0.3);
  await page.screenshot({ path: 'docs/shots/liveops-mist-hollow-dawn-956x440.png' });
  // the Ridge tops from ~420 m away on lower ground, in rain
  const cx = caps.reduce((a, s) => a + s.x, 0) / caps.length, cz = caps.reduce((a, s) => a + s.z, 0) / caps.length;
  const ex = cx + 300, ez = cz + 300;
  await look(page, [ex, ez], [cx, cz], 150, 0.45, 'rain', 'high', 4);
  await page.waitForTimeout(4000);
  const s2 = await info(page);
  expect(s2.cap).toBeGreaterThan(0.5);
  await page.screenshot({ path: 'docs/shots/liveops-mist-ridge-cap-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-MIST on the family (v1) world: mist on the lake at dawn', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=1');
  const all = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfMist: MI }).__tfMist.all)) as S[]);
  expect(all.length).toBeGreaterThan(10);
  const lake = all.filter((s) => s.r > 14);
  expect(lake.length).toBeGreaterThan(4);
  const lv = lake[0]!.y;
  const cx = lake.reduce((a, s) => a + s.x, 0) / lake.length, cz = lake.reduce((a, s) => a + s.z, 0) / lake.length;
  const far = [...lake].sort((a, b) => Math.hypot(b.x - cx, b.z - cz) - Math.hypot(a.x - cx, a.z - cz))[0]!;
  const k = (Math.hypot(far.x - cx, far.z - cz) + 22) / Math.max(1, Math.hypot(far.x - cx, far.z - cz));
  await look(page, [cx + (far.x - cx) * k, cz + (far.z - cz) * k], [cx, cz], lv, 0.27, 'clear');
  await page.waitForTimeout(4000);
  const dawn = await info(page);
  expect(dawn.level).toBeGreaterThan(0.3);
  expect(dawn.shown).toBeGreaterThan(3);
  await page.screenshot({ path: 'docs/shots/liveops-mist-v1-lake-dawn-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
