import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-HORIZON at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics): the
 * distant country seen from the camp toward the Ridge (snowy mountains) and across the plain (low blue hills); fog
 * swallows it; Low draws nothing; ?horizon=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HZ = { on: boolean; visible: boolean; rings: number; ridgeAng: number };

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
    tf.state.timeOfDay = (window as unknown as { __tfTime?: number }).__tfTime ?? 0.42;
    tf.state.weather = (window as unknown as { __tfWx?: string }).__tfWx ?? 'clear';
    const p = tf.state.player.position;
    p.x = (ex as number) + 18; p.z = (ez as number) + 18; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex as number, Math.max(tf.heightAt(ex as number, ez as number), ay as number - 1) + (u as number), ez as number], [ax as number, ay as number, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], at[2], quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfHorizon: HZ }).__tfHorizon)) as HZ);
const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z] as const);

test('GFX-HORIZON H1: hills and snowy mountains on the horizon', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await page.waitForTimeout(1000);
  const i = await info(page);
  expect(i.on).toBe(true);
  expect(i.rings).toBe(3);
  expect(i.visible).toBe(true);
  // from an open spot east of the camp, toward the Ridge (north-west): the mountains rise that way
  const ex = 300, ez = 200;
  const y = await hAt(page, ex, ez);
  const ax = ex + Math.sin(i.ridgeAng) * 400, az = ez + Math.cos(i.ridgeAng) * 400;
  await look(page, [ex, ez], 1.7, [ax, y + 3, az]);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-horizon-mountains-956x440.png' });
  // the other way: low hills across the plain
  await look(page, [ex, ez], 1.7, [ex - Math.sin(i.ridgeAng) * 400, y + 3, ez - Math.cos(i.ridgeAng) * 400]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-horizon-hills-956x440.png' });
  // Low draws none
  await look(page, [ex, ez], 2.5, [ax, y + 25, az], 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).visible).toBe(false);
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HORIZON H2: the low sun warms the hills it faces, the far side stands dark against the light', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await page.evaluate(() => { (window as unknown as { __tfTime?: number }).__tfTime = 0.272; });
  const ex = 300, ez = 200;
  const y = await hAt(page, ex, ez);
  // the sun rises in the east (+x): looking west it is behind us
  await look(page, [ex, ez], 1.7, [ex - 400, y + 3, ez]);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-horizon-dawn-west-956x440.png' });
  await look(page, [ex, ez], 1.7, [ex + 400, y + 3, ez]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'docs/shots/liveops-horizon-dawn-east-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-HORIZON: ?horizon=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&horizon=0');
  expect(await page.evaluate(() => (window as unknown as { __tfHorizon?: unknown }).__tfHorizon === undefined)).toBe(true);
  await browser.close();
});
