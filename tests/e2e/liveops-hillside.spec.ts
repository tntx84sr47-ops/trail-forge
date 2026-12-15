import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HILLSIDE at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): a
 * band of terracettes from below on its slope, then a slip; Low draws nothing; ?hillside=0 adds nothing. SwiftShader:
 * colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Band = { x: number; z: number; slope: number; tracks: { pts: { x: number; z: number }[] }[] };
type Slip = { x: number; z: number; yaw: number; len: number; wide: number };
type Gully = { pts: { x: number; z: number; w: number }[] };
type HI = { on: boolean; reach: number; bands: Band[]; slips: Slip[]; gullies: Gully[]; stones: number };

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

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfHillside: HI }).__tfHillside)) as HI);

/** Downhill direction at (x, z) from the game's own ground. */
const downhill = (page: import('@playwright/test').Page, x: number, z: number) => page.evaluate(([px, pz]) => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const e = 1.5;
  const gx = (tf.heightAt(px! + e, pz!) - tf.heightAt(px! - e, pz!)) / (2 * e), gz = (tf.heightAt(px!, pz! + e) - tf.heightAt(px!, pz! - e)) / (2 * e);
  const g = Math.hypot(gx, gz) || 1;
  return { dx: -gx / g, dz: -gz / g, y: tf.heightAt(px!, pz!) };
}, [x, z] as const);

test('GFX-HILLSIDE H1: terracettes along the contour of a grassy slope, a slip of bare earth', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.bands.length).toBeGreaterThan(20);
  expect(all.slips.length).toBeGreaterThan(3);
  // a rich band: most tracks, steepest
  const b = [...all.bands].sort((p, q) => q.tracks.length * 10 + q.slope - (p.tracks.length * 10 + p.slope))[0]!;
  const d = await downhill(page, b.x, b.z);
  // from 16 m below it, a little to one side, looking up at it
  await look(page, [b.x + d.dx * 16 + d.dz * 4, b.z + d.dz * 16 - d.dx * 4], 1.7, [b.x, d.y, b.z]);
  await page.waitForTimeout(4000);
  expect((await info(page)).reach).toBe(170);
  await page.screenshot({ path: 'docs/shots/liveops-hillside-terracettes-956x440.png' });
  const s = all.slips[0]!;
  const sd = await downhill(page, s.x, s.z);
  await look(page, [s.x + sd.dx * 11 + sd.dz * 3, s.z + sd.dz * 11 - sd.dx * 3], 1.7, [s.x, sd.y - 0.5, s.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-hillside-slip-956x440.png' });
  await look(page, [b.x + d.dx * 16, b.z + d.dz * 16], 1.7, [b.x, d.y, b.z], 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&hillside=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfHillside?: HI }).__tfHillside?.on ?? false)).toBe(false);
  await off.browser.close();
});

test('GFX-HILLSIDE H2: a dry gully of stones down the fall line', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.gullies.length).toBeGreaterThan(6);
  expect(all.stones).toBeGreaterThan(50);
  const g = [...all.gullies].sort((a, b) => b.pts.length - a.pts.length)[0]!;
  const foot = g.pts[g.pts.length - 1]!, mid = g.pts[Math.floor(g.pts.length * 0.55)]!;
  const tx = mid.x - foot.x, tz = mid.z - foot.z, l = Math.hypot(tx, tz) || 1;
  const my = await page.evaluate(([x, z]) => (window as unknown as { __tf: TF }).__tf.heightAt(x as number, z as number), [mid.x, mid.z] as const);
  // from below its foot and a little aside, looking up the gully
  await look(page, [foot.x - (tx / l) * 7 + (tz / l) * 4, foot.z - (tz / l) * 7 - (tx / l) * 4], 1.8, [mid.x, my, mid.z]);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/shots/liveops-hillside-gully-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
