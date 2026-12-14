import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-RAINBOW at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): after rain the bow stands round
 * the anti-solar point. Evening at the camp looking east (away from the low sun): bow off / on; a morning view looking
 * west; at noon the game's rainbow timer runs but no bow shows (the sun is too high). Shaders compile; ?rainbow=0 adds
 * nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type RB = { amount: number; raw: number; sunElev: number; since: number; force: number | null; hidden: boolean };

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

/** Pin time and a clear sky with the game's rainbow timer running; look along the anti-solar azimuth, a little up. */
const look = (page: import('@playwright/test').Page, tod: number) =>
  page.evaluate((t) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = t;
    tf.state.weather = 'clear';
    tf.state.rainbowT = 18;
    const a = (t - 0.25) * Math.PI * 2;
    const sx = Math.cos(a) * 180, sz = Math.sin(a * 0.35) * 40;
    const l = Math.hypot(sx, sz);
    const p = tf.state.player.position;
    const eye = [p.x, p.y + 3, p.z];
    tf.camAt(eye, [eye[0]! - (sx / l) * 100, eye[1]! + 18, eye[2]! - (sz / l) * 100]);
  }, tod);

test('GFX-RAINBOW: optical bow opposite a low sun after rain, none at noon, ?rainbow=0 off', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const has = await page.evaluate(() => !!(window as unknown as { __tfRainbow?: RB }).__tfRainbow);
  const info: Record<string, RB> = {};
  const set = (k: 'hidden', v: boolean) => page.evaluate(([kk, vv]) => { ((window as unknown as { __tfRainbow: RB }).__tfRainbow as unknown as Record<string, unknown>)[kk as string] = vv; }, [k, v] as const);
  for (const [tag, tod] of [['evening', 0.7], ['morning', 0.3], ['noon', 0.5]] as const) {
    await page.evaluate(() => { (window as unknown as { __tfRainbow: RB }).__tfRainbow.force = null; });
    await look(page, tod);
    await page.waitForTimeout(5000); // the bow fades in over a few seconds of game time
    await look(page, tod);
    await page.waitForTimeout(500);
    info[tag] = await page.evaluate(() => ({ ...(window as unknown as { __tfRainbow: RB }).__tfRainbow }));
    // SwiftShader runs a few FPS, so the 4 s fade-in takes long in game time: pin the full bow (times the sun rule) for the shots
    await page.evaluate((el) => { const r = (window as unknown as { __tfRainbow: RB }).__tfRainbow; r.force = el < 42 ? 1 : 0; }, info[tag]!.sunElev);
    for (const [v, h] of [['off', true], ['on', false]] as const) {
      if (tag === 'noon' && v === 'off') continue;
      await set('hidden', h);
      await look(page, tod);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `docs/shots/liveops-rainbow-${tag}-${v}-956x440.png` });
    }
  }
  await browser.close();

  const off = await open('?gpu=1&world=2&rainbow=0');
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfRainbow?: unknown }).__tfRainbow);
  await off.browser.close();
  console.log('[GFX-RAINBOW]', JSON.stringify({ has, info, offState, errors }));
  expect(errors).toEqual([]);
  expect(has).toBe(true);
  expect(info.evening!.sunElev).toBeGreaterThan(5);
  expect(info.evening!.sunElev).toBeLessThan(30);
  expect(info.evening!.amount).toBeGreaterThan(0.05);
  expect(info.morning!.amount).toBeGreaterThan(0.05);
  expect(info.noon!.sunElev).toBeGreaterThan(60);
  expect(info.noon!.raw).toBeGreaterThan(0.05); // the timer runs ...
  expect(info.noon!.amount).toBe(0); // ... but the sun is too high for a bow
  expect(offState).toBe(false);
});
