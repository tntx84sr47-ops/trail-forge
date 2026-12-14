import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-WINDMILL at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): the Meadow tower mill on the
 * default (Moontrail) map. From the windmill_view discovery and from close by: clear weather (canvas set, sails turning)
 * and a storm (sails stopped, bare lattice), each with the mill hidden / shown on the same page (shots to docs/shots);
 * the sails really turn; none on a Florida world; ?windmill=0 adds nothing. SwiftShader: colours and shapes only.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type WM = { site: { x: number; y: number; z: number } | null; built: boolean; rpm: number; capYaw: number; canvas: boolean; angle: number; hidden: boolean; force: Record<string, unknown> | null };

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

/** `from`: 'view' = the windmill_view discovery (-345, 250); 'close' = 28 m in front of the sails. */
const look = (page: import('@playwright/test').Page, from: 'view' | 'close', weather: string, angle: number | null) =>
  page.evaluate(([f, w, ang]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const wm = (window as unknown as { __tfWindmill: WM }).__tfWindmill;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = w;
    const s = wm.site!;
    wm.force = { weather: w as string, ...(ang === null ? {} : { angle: ang as number }), capYaw: Math.atan2(-345 - s.x, 250 - s.z) };
    const p = tf.state.player.position;
    if (f === 'view') { p.x = -345; p.z = 250; } else { const a = Math.atan2(-345 - s.x, 250 - s.z); p.x = s.x + Math.sin(a) * 28; p.z = s.z + Math.cos(a) * 28; }
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([p.x, p.y + 2.2, p.z], [s.x, s.y + 9, s.z]);
    return { s, p: { x: p.x, z: p.z } };
  }, [from, weather, angle] as const);

test('GFX-WINDMILL: Meadow mill turns with the wind, stops bare in a storm, Moontrail only, ?windmill=0 off', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfWindmill: WM }).__tfWindmill)) as WM);
  const hide = (h: boolean) => page.evaluate((hh) => { (window as unknown as { __tfWindmill: WM }).__tfWindmill.hidden = hh; }, h);
  const shots: Record<string, unknown> = {};
  for (const [from, w] of [['view', 'clear'], ['close', 'clear'], ['close', 'storm']] as const) {
    shots[from + w] = await look(page, from, w, null);
    await page.waitForTimeout(5000);
    shots[from + w + 'Info'] = await page.evaluate(() => ({ ...(window as unknown as { __tfWindmill: WM }).__tfWindmill, site: 0 }));
    for (const [v, h] of [['off', true], ['on', false]] as const) {
      await hide(h);
      await look(page, from, w, 0.35);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `docs/shots/liveops-windmill-${from}-${w}-${v}-956x440.png` });
    }
  }
  // the sails turn on their own in a breeze
  await look(page, 'close', 'clear', null);
  await page.evaluate(() => { const wm = (window as unknown as { __tfWindmill: WM }).__tfWindmill; wm.force = { weather: 'clear', wind: 0.4 }; });
  const a0 = await page.evaluate(() => (window as unknown as { __tfWindmill: WM }).__tfWindmill.angle);
  await page.waitForTimeout(4000);
  const a1 = await page.evaluate(() => (window as unknown as { __tfWindmill: WM }).__tfWindmill.angle);
  await browser.close();

  const off = await open('?gpu=1&world=2&windmill=0');
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfWindmill?: unknown }).__tfWindmill);
  await off.browser.close();
  const fl = await open('?gpu=1&world=2');
  await fl.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
  await fl.page.waitForTimeout(4000);
  const flInfo = await fl.page.evaluate(() => { const w = (window as unknown as { __tfWindmill: WM }).__tfWindmill; return { site: w.site, built: w.built }; });
  await fl.browser.close();
  console.log('[GFX-WINDMILL]', JSON.stringify({ site: info0.site, shots, a0, a1, offState, flInfo, errors }));
  expect(errors).toEqual([]);
  expect(info0.site).toBeTruthy();
  const clear = shots.closeclearInfo as WM, storm = shots.closestormInfo as WM;
  expect(clear.built).toBe(true);
  expect(clear.canvas).toBe(true);
  expect(storm.canvas).toBe(false);
  expect(a1).not.toBeCloseTo(a0, 3);
  expect(offState).toBe(false);
  expect(flInfo.site).toBeNull();
  expect(flInfo.built).toBe(false);
});
