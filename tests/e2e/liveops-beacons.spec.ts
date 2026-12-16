import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HAYMAKING at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * H1 a hay meadow by a village — the mown stubble swaths, windrows and haycocks; H2 the thatched hayrick; H3 the
 * drying racks and the mowers' tools; Low draws
 * nothing; ?haymaking=0 adds nothing. SwiftShader: colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type BE = { village: string; x: number; z: number; yaw: number; y: number };
type SI = { on: boolean; reach: number; beacons: BE[]; night: number | null; shown: { beacons: number; fires: number; glow: number } };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfBeacons: SI }).__tfBeacons)) as SI);



const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

/** Night, and a night on which `b` is lit (tries the nights in turn until its fire shows). */
async function nightLit(page: import('@playwright/test').Page, near: boolean): Promise<boolean> {
  for (let n = 0; n < 24; n++) {
    await page.evaluate((k) => {
      const w = window as unknown as { __tf: TF; __tfBeacons: SI };
      w.__tf.state.timeOfDay = 0.94;
      w.__tfBeacons.night = k;
    }, n);
    await page.waitForTimeout(500);
    const i = await info(page);
    if (near ? i.shown.fires > 0 : i.shown.glow > 0) return true;
  }
  return false;
}

test('GFX-BEACONS B1–B2: a hill beacon by day, lit at night', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => (window as unknown as { __tfBeacons: SI }).__tfBeacons.beacons.length > 0, null, { timeout: 90_000 });
  const i0 = await info(page);
  expect(i0.beacons.length).toBeGreaterThanOrEqual(2);
  const b = i0.beacons[0]!;
  // by day: from the village side, a little off, looking up at the platform and its basket
  const a = b.yaw + 0.45;
  const y = await hAt(page, b.x, b.z);
  await look(page, [b.x + Math.sin(a) * 13, b.z + Math.cos(a) * 13], 1.7, [b.x, y + 2.6, b.z]);
  await page.waitForTimeout(4500);
  let i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.beacons).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-beacons-day-956x440.png' });
  // at night, near: the fire in the basket
  expect(await nightLit(page, true)).toBe(true);
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.94; });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-beacons-night-956x440.png' });
  // from its village far below: the glow on the hill
  const v = await page.evaluate((id) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const q = st.villages.find((w: { id: string }) => w.id === id);
    return { x: q.center.x as number, z: q.center.z as number };
  }, b.village);
  const yb = await hAt(page, b.x, b.z);
  await look(page, [v.x, v.z], 6, [b.x, yb + 45, b.z]);
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.94; });
  await page.waitForTimeout(3500);
  i = await info(page);
  expect(i.shown.glow).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-beacons-glow-956x440.png' });
  await look(page, [0, 0], 2, [5, 0, 5], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-BEACONS: ?beacons=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&beacons=0');
  expect(await page.evaluate(() => (window as unknown as { __tfBeacons?: unknown }).__tfBeacons === undefined)).toBe(true);
  await browser.close();
});
