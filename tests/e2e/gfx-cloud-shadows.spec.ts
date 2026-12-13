import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-5 cloud shadows at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1 = no software LITE art): cloud shade
 * drifts over the land. One page, one view over the open meadow: the same frame with the shade pinned off and on (an A/B
 * without page-load variance), shots to docs/shots; the shaders compile (no WebGL errors), the uniform is live, the shade
 * moves with the wind, there is none at night, and ?clouds=0 leaves three's chunks untouched.
 * SwiftShader renders it: colours are right, speed is not a phone claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; sceneInfo(): any; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Clouds = { u: { x: number; y: number; z: number; w: number }; params(): { cover: number; strength: number }; settle(w: string, t: number): void; force(w: number | null): void };

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    const p = tf.state.player.position;
    p.x = 243; p.z = -195; p.y = tf.heightAt(p.x, p.z) + 0.1; // the open meadow by Tinnik's mud (also used by b1-boss-pile)
  });
  return { browser, page, errors };
}

const view = (page: import('@playwright/test').Page, tod: number, weather: string) =>
  page.evaluate(([tt, w]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.timeOfDay = tt;
    tf.state.weather = w;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const p = tf.state.player.position;
    tf.camAt([p.x - 18, p.y + 22, p.z - 6], [p.x + 30, p.y, p.z + 10]);
  }, [tod, weather] as const);

test('GFX-5: cloud shadows — shade over the land, drifting, none at night, ?clouds=0 off', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await open('?gpu=1');
  const out: Record<string, unknown> = {};
  for (const [name, tod, weather] of [['noon', 0.5, 'clear'], ['rain', 0.5, 'rain']] as const) {
    await view(page, tod, weather);
    await page.waitForTimeout(2000);
    for (const [tag, w] of [['off', 0], ['on', null]] as const) {
      await page.evaluate(([ww, wt, tt]) => { const c = (window as unknown as { __tfClouds: Clouds }).__tfClouds; c.settle(wt as string, tt as number); c.force(ww as number | null); }, [w, weather, tod] as const);
      await view(page, tod, weather);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `docs/shots/gfx5-clouds-${name}-${tag}-956x440.png` });
    }
    out[name] = await page.evaluate(() => ({ ...(window as unknown as { __tfClouds: Clouds }).__tfClouds.u }));
  }
  // drift: the offset moves between two reads a second apart
  const a = await page.evaluate(() => ({ ...(window as unknown as { __tfClouds: Clouds }).__tfClouds.u }));
  await page.waitForTimeout(1000);
  const b = await page.evaluate(() => ({ ...(window as unknown as { __tfClouds: Clouds }).__tfClouds.u }));
  // night: the strength target is 0
  await page.evaluate(() => { const c = (window as unknown as { __tfClouds: Clouds }).__tfClouds; c.force(null); c.settle('clear', 0.9); });
  await view(page, 0.9, 'clear');
  await page.waitForTimeout(400);
  const night = await page.evaluate(() => ({ ...(window as unknown as { __tfClouds: Clouds }).__tfClouds.u }));
  await browser.close();

  const off = await open('?gpu=1&clouds=0');
  const offState = await off.page.evaluate(() => ({ clouds: !!(window as unknown as { __tfClouds?: unknown }).__tfClouds }));
  await off.browser.close();
  console.log('[GFX-5]', JSON.stringify({ out, a, b, night, offState, errors }));
  expect(errors).toEqual([]);
  expect((out.noon as { w: number }).w).toBeGreaterThan(0.3);
  expect((out.rain as { z: number }).z).toBeGreaterThan((out.noon as { z: number }).z);
  expect(a.x).not.toBe(b.x);
  expect(night.w).toBeLessThan(0.02); // eases toward 0 (one frame of the old time of day may run before the view switch)
  expect(offState.clouds).toBe(false);
});
