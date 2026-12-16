import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HEATHER at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * H1 the heather moor — ling cushions in a patchy mosaic (purple in flower, brown-green out of it) and bilberry at the
 * wood's edge — on the open high ground, near and from a little above; ?heather=0 adds nothing. SwiftShader: colours
 * and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type CL = { kind: string; x: number; z: number; bloom: number };
type BS = { x: number; z: number; yaw: number; len: number; wide: number; age: string };
type HI = {
  on: boolean; reach: number; trees: number; ash: number; shown: { bloom: number; old: number; bilberry: number; char: number };
  burns(x: number, z: number, r: number): BS[];
  find(x: number, z: number, r: number): { x: number; z: number; y: number } | null; near(x: number, z: number, r: number): CL[];
};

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

const look = (page: import('@playwright/test').Page, eye: [number, number], up: number, at: [number, number], tod = 0.42) =>
  page.evaluate(([ex, ez, u, ax, az, t]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = t;
    tf.state.weather = 'clear';
    const p = tf.state.player.position;
    p.x = (ex as number) + 30; p.z = (ez as number) + 30; p.y = tf.heightAt(p.x, p.z) + 0.1;
    const ey = tf.heightAt(ex as number, ez as number) + (u as number);
    tf.camAt([ex as number, ey, ez as number], [ax as number, tf.heightAt(ax as number, az as number) + 0.3, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], tod] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const h = (window as unknown as { __tfHeather: HI }).__tfHeather;
  return { on: h.on, reach: h.reach, trees: h.trees, ash: h.ash, shown: { ...h.shown } };
});

/** The open moor with the thickest heather near (x, z). */
const findMoor = (page: import('@playwright/test').Page, x: number, z: number, r: number) =>
  page.evaluate(([a, b, c]) => (window as unknown as { __tfHeather: HI }).__tfHeather.find(a as number, b as number, c as number), [x, z, r]);

test('GFX-HEATHER H1: heather and bilberry on the open high ground', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 10]);
  await page.waitForFunction(() => !!(window as unknown as { __tfHeather?: HI }).__tfHeather, null, { timeout: 60_000 });
  // the thickest moor in the west and north-east high ground
  const spots = [];
  for (const [x, z] of [[-400, -600], [300, -500], [-600, 200], [500, 400]] as const) {
    const s = await findMoor(page, x, z, 220);
    if (s) spots.push(s);
  }
  console.log(`moor spots: ${spots.map((s) => `${s.x},${s.z} y${s.y.toFixed(0)}`).join(' | ')}`);
  expect(spots.length).toBeGreaterThan(0);
  const s = spots[0]!;
  const cl = await page.evaluate(([a, b]) => (window as unknown as { __tfHeather: HI }).__tfHeather.near(a as number, b as number, 40), [s.x, s.z]);
  console.log(`clumps within 40 m: ${cl.length} (heather ${cl.filter((c) => c.kind === 'heather').length}, bilberry ${cl.filter((c) => c.kind === 'bilberry').length})`);
  expect(cl.length).toBeGreaterThan(20);
  await look(page, [s.x - 14, s.z - 14], 1.7, [s.x + 6, s.z + 6]);
  await page.waitForTimeout(4500);
  let i = await info(page);
  console.log(`near: ${JSON.stringify(i)}`);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.bloom + i.shown.old).toBeGreaterThan(20);
  await page.screenshot({ path: 'docs/shots/liveops-heather-near-956x440.png' });
  await look(page, [s.x - 40, s.z - 40], 12, [s.x + 20, s.z + 20]);
  await page.waitForTimeout(4500);
  i = await info(page);
  console.log(`above: ${JSON.stringify(i)}`);
  await page.screenshot({ path: 'docs/shots/liveops-heather-above-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HEATHER H2: the muirburn mosaic — a fresh burn and the regrowth', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 10]);
  await page.waitForFunction(() => !!(window as unknown as { __tfHeather?: HI }).__tfHeather, null, { timeout: 60_000 });
  const all = await page.evaluate(() => (window as unknown as { __tfHeather: HI }).__tfHeather.burns(0, 0, 900));
  console.log(`strips: ${all.length} (fresh ${all.filter((s) => s.age === 'fresh').length}, young ${all.filter((s) => s.age === 'young').length}, building ${all.filter((s) => s.age === 'building').length})`);
  const f = all.filter((s) => s.age === 'fresh').sort((a, b) => b.len * b.wide - a.len * a.wide)[0]!;
  expect(f).toBeTruthy();
  // from the side, across the strip, a little above: the black strip in the heather
  const sx = Math.cos(f.yaw + Math.PI / 2), sz = Math.sin(f.yaw + Math.PI / 2);
  await look(page, [f.x + sx * (f.wide / 2 + 9) - Math.cos(f.yaw) * 14, f.z + sz * (f.wide / 2 + 9) - Math.sin(f.yaw) * 14], 6, [f.x + Math.cos(f.yaw) * 4, f.z + Math.sin(f.yaw) * 4]);
  await page.waitForTimeout(4500);
  let i = await info(page);
  console.log(`fresh ${f.x.toFixed(0)},${f.z.toFixed(0)} ${f.len.toFixed(0)}x${f.wide.toFixed(0)}: ${JSON.stringify(i)}`);
  expect(i.ash).toBeGreaterThan(0);
  expect(i.shown.char).toBeGreaterThan(10);
  await page.screenshot({ path: 'docs/shots/liveops-heather-muirburn-956x440.png' });
  // a young strip next: low green regrowth
  const y = all.filter((s) => s.age === 'young').sort((a, b) => b.len * b.wide - a.len * a.wide)[0];
  if (y) {
    const yx = Math.cos(y.yaw + Math.PI / 2), yz = Math.sin(y.yaw + Math.PI / 2);
    await look(page, [y.x + yx * (y.wide / 2 + 8), y.z + yz * (y.wide / 2 + 8)], 5, [y.x, y.z]);
    await page.waitForTimeout(4500);
    i = await info(page);
    console.log(`young ${y.x.toFixed(0)},${y.z.toFixed(0)}: ${JSON.stringify(i)}`);
    await page.screenshot({ path: 'docs/shots/liveops-heather-regrowth-956x440.png' });
  }
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HEATHER: ?heather=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&heather=0');
  await look(page, [0, 0], 2, [10, 10]);
  await page.waitForTimeout(1500);
  const n = await page.evaluate(() => {
    const h = (window as unknown as { __tfHeather?: HI }).__tfHeather;
    return h ? h.shown.bloom + h.shown.old + h.shown.bilberry : 0;
  });
  expect(n).toBe(0);
  await browser.close();
});
