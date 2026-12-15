import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-CRAGS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): the
 * biggest crag on the Ridge from downhill, the same view without the layer, and a wide view along the Ridge slope with
 * its outcrops; Low draws nothing; ?crags=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type O = { x: number; z: number; slope: number; dx: number; dz: number; r: number; slabs: unknown[] };
type CI = { on: boolean; reach: number; hidden: boolean; crags: number; erratics: number; slabs: number; stones: number; aprons: number; near(x: number, z: number, r: number): O[] };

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

/** From `back` m downhill of the crag at (x, z), `up` m above the ground, looking at it. */
const look = (page: import('@playwright/test').Page, o: O, back: number, up: number, side = 0, quality = 'high') =>
  page.evaluate(([ox, oz, dx, dz, bk, upm, sd, q]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = 0.5;
    tf.state.weather = 'clear';
    const ex = (ox as number) + (dx as number) * (bk as number) - (dz as number) * (sd as number);
    const ez = (oz as number) + (dz as number) * (bk as number) + (dx as number) * (sd as number);
    const p = tf.state.player.position;
    p.x = ex - (dz as number) * 25; p.z = ez + (dx as number) * 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex, tf.heightAt(ex, ez) + (upm as number), ez], [ox as number, tf.heightAt(ox as number, oz as number) + 1, oz as number]);
  }, [o.x, o.z, o.dx, o.dz, back, up, side, quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const c = (window as unknown as { __tfCrags: CI }).__tfCrags;
  return { on: c.on, reach: c.reach, crags: c.crags, erratics: c.erratics, slabs: c.slabs, stones: c.stones, aprons: c.aprons };
});

test('GFX-CRAGS C1–C3: rock outcrops, scree fans and erratics on the steep Ridge slopes', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const ridge = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfCrags: CI }).__tfCrags.near(-600, -500, 320))) as O[]);
  expect(ridge.length).toBeGreaterThan(40);
  const big = [...ridge].filter((o) => o.slope >= 16).sort((a, b) => b.r - a.r)[0]!;
  await look(page, big, 14, 2.2);
  await page.waitForTimeout(4500);
  const s1 = await info(page);
  expect(s1.reach).toBe(230);
  expect(s1.slabs).toBeGreaterThan(20);
  await page.screenshot({ path: 'docs/shots/liveops-crags-outcrop-956x440.png' });
  await page.evaluate(() => { (window as unknown as { __tfCrags: CI }).__tfCrags.hidden = true; });
  await look(page, { ...big, x: big.x + 0.01 }, 14, 2.2);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/liveops-crags-outcrop-off-956x440.png' });
  await page.evaluate(() => { (window as unknown as { __tfCrags: CI }).__tfCrags.hidden = false; });
  // C2: the scree fan below it, from further down and to the side
  await look(page, big, 24, 5, 9);
  await page.waitForTimeout(3500);
  const s2 = await info(page);
  expect(s2.stones).toBeGreaterThan(20);
  expect(s2.aprons).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-crags-scree-956x440.png' });
  // C3: a boulder field (an erratic group on gentle ground), from 16 m away
  const field = [...ridge].filter((o) => o.slope < 16 && o.slabs.length >= 4).sort((a, b) => b.slabs.length - a.slabs.length)[0];
  expect(field).toBeTruthy();
  await look(page, field!, 16, 2.4, 4);
  await page.waitForTimeout(3500);
  expect((await info(page)).erratics).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-crags-erratics-956x440.png' });
  // the crag with most others within 60 m, from 45 m downhill and a little to the side
  const near = (o: O) => ridge.filter((q) => Math.hypot(q.x - o.x, q.z - o.z) < 60).length;
  const hub = [...ridge].sort((a, b) => near(b) - near(a))[0]!;
  await look(page, hub, 55, 16, 20);
  await page.waitForTimeout(4500);
  expect((await info(page)).crags).toBeGreaterThan(8);
  await page.screenshot({ path: 'docs/shots/liveops-crags-slope-956x440.png' });
  await look(page, hub, 55, 16, 20, 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&crags=0');
  expect(await off.page.evaluate(() => (window as unknown as { __tfCrags?: CI }).__tfCrags?.on ?? false)).toBe(false);
  await off.browser.close();
});
