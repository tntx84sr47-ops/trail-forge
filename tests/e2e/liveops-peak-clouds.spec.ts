import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-PEAK-CLOUDS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): cap and banner clouds on the
 * Stone Ridge tops. Same camera from the home camp toward the ridge with the clouds off / clear-weather cap / rain-weather
 * shroud, plus a closer look from the ridge flank (shots to docs/shots); shaders compile, summits are found on v2 and none on
 * a v1 world, ?peakclouds=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PC = { summits: { x: number; y: number; z: number }[]; amount: number; base: number; puffs: number; force: string | null };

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

/** Pin the weather look (`force`: null = clouds hidden via amount 0 is not possible, so 'off' uses the ?peakclouds=0 page). */
const look = (page: import('@playwright/test').Page, weather: string, eyeOff: number[], from: 'camp' | 'flank') =>
  page.evaluate(([w, off, f]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = w === 'off' ? 'clear' : w;
    const pc = (window as unknown as { __tfPeakClouds?: PC }).__tfPeakClouds;
    if (pc) pc.force = w === 'off' ? null : (w as string);
    const top = pc?.summits[0] ?? { x: -725, y: 200, z: -650 };
    const p = tf.state.player.position;
    if (f === 'flank') { p.x = top.x + 260; p.z = top.z + 300; p.y = tf.heightAt(p.x, p.z) + 0.1; }
    const o = off as number[];
    tf.camAt([p.x + o[0]!, p.y + o[1]!, p.z + o[2]!], [top.x, top.y - 20, top.z]);
    return { top, playerY: p.y };
  }, [weather, eyeOff, from] as const);

test('GFX-PEAK-CLOUDS: caps on the ridge tops, shroud in rain, none on v1, ?peakclouds=0 off', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfPeakClouds: PC }).__tfPeakClouds)) as PC);
  const shots: Record<string, unknown> = {};
  const hide = (h: boolean) => page.evaluate((hh) => { (window as unknown as { __tfPeakClouds: PC & { hidden: boolean } }).__tfPeakClouds.hidden = hh; }, h);
  for (const [w, from] of [['clear', 'camp'], ['rain', 'camp'], ['clear', 'flank'], ['rain', 'flank']] as const) {
    const eye = from === 'camp' ? [8, 14, 8] : [20, 20, 30];
    shots[w + from] = await look(page, w, eye, from);
    await page.waitForTimeout(from === 'flank' && w === 'clear' ? 6000 : 1500); // terrain streams in at the flank
    shots[w + from + 'Info'] = await page.evaluate(() => ({ ...(window as unknown as { __tfPeakClouds: PC }).__tfPeakClouds, summits: 0 }));
    for (const [tag, h] of [['off', true], ['on', false]] as const) {
      await hide(h);
      await look(page, w, eye, from);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `docs/shots/liveops-peak-clouds-${from}-${w}-${tag}-956x440.png` });
    }
  }
  await browser.close();

  const off = await open('?gpu=1&world=2&peakclouds=0');
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfPeakClouds?: unknown }).__tfPeakClouds);
  await off.browser.close();

  const v1 = await open('?gpu=1');
  const v1Info = await v1.page.evaluate(() => ({ ...(window as unknown as { __tfPeakClouds: PC }).__tfPeakClouds }));
  await v1.browser.close();
  console.log('[GFX-PEAK-CLOUDS]', JSON.stringify({ summits: info0.summits, shots, offState, v1: { n: v1Info.summits.length, puffs: v1Info.puffs }, errors }));
  expect(errors).toEqual([]);
  expect(info0.summits.length).toBeGreaterThan(0);
  expect(info0.summits[0]!.y).toBeGreaterThan(190);
  const clear = shots.clearcampInfo as PC, rain = shots.raincampInfo as PC;
  expect(clear.puffs).toBeGreaterThan(0);
  expect(rain.amount).toBeGreaterThan(clear.amount);
  expect(rain.base).toBeLessThan(clear.base);
  expect(offState).toBe(false);
  expect(v1Info.summits.length).toBe(0);
  expect(v1Info.puffs).toBe(0);
});
