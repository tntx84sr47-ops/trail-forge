import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-SNOWFALL at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1): rain falls as snow above the snowline.
 * On the ridge top in rain the flakes take over (share ~1, rain streaks thinned to nothing); lower down it stays rain;
 * ?snowfall=0 keeps the plain rain. Shots to docs/shots (same spot, same camera). SwiftShader: colours, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Fall = { share: number; amount: number; flakes: number; rainLeft: number };
const PEAK = { x: -725, z: -650 };
const LOW = { x: -575, z: -480 }; // ~120 m, well under the line

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.waitForTimeout(1500);
  return { browser, page, errors };
}

/** Stand at a spot in rain at noon, line pinned at 160 m, camera behind the player across the slope. */
const stand = (page: import('@playwright/test').Page, at: { x: number; z: number }) =>
  page.evaluate((pt) => {
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    (window as unknown as { __tfSnow?: { force(l: number | null): void } }).__tfSnow?.force(160);
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'rain';
    const p = tf.state.player.position;
    p.x = pt.x; p.z = pt.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([p.x + 6, p.y + 3.2, p.z + 6], [p.x - 10, p.y + 0.5, p.z - 12]);
    return p.y;
  }, at);

const fall = (page: import('@playwright/test').Page) => page.evaluate(() => ({ ...(window as unknown as { __tfSnowfall: Fall }).__tfSnowfall }));

test('GFX-SNOWFALL: snow instead of rain on the ridge top, rain lower down, ?snowfall=0 off', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const topY = await stand(page, PEAK);
  await page.waitForTimeout(6000); // terrain around the spot + the rain ramps in
  await stand(page, PEAK);
  await page.waitForTimeout(800);
  const top = await fall(page);
  await page.screenshot({ path: 'docs/shots/liveops-snowfall-top-956x440.png' });
  const lowY = await stand(page, LOW);
  await page.waitForTimeout(5000);
  await stand(page, LOW);
  await page.waitForTimeout(800);
  const low = await fall(page);
  await page.screenshot({ path: 'docs/shots/liveops-snowfall-low-956x440.png' });
  await browser.close();

  const off = await open('?gpu=1&world=2&snowfall=0');
  await stand(off.page, PEAK);
  await off.page.waitForTimeout(6000);
  await stand(off.page, PEAK);
  await off.page.waitForTimeout(800);
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfSnowfall?: unknown }).__tfSnowfall);
  await off.page.screenshot({ path: 'docs/shots/liveops-snowfall-top-off-956x440.png' });
  await off.browser.close();
  console.log('[GFX-SNOWFALL]', JSON.stringify({ topY, lowY, top, low, offState, errors }));
  expect(errors).toEqual([]);
  expect(topY).toBeGreaterThan(165);
  expect(top.share).toBeGreaterThan(0.98);
  expect(top.flakes).toBeGreaterThan(0);
  expect(top.amount).toBeGreaterThan(0.3);
  expect(top.rainLeft).toBe(0);
  expect(lowY).toBeLessThan(160 - 28);
  expect(low.share).toBe(0);
  expect(low.rainLeft).toBeGreaterThan(0.3);
  expect(offState).toBe(false);
});
