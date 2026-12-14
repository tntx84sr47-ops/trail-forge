import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-SNOWLINE at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1 = no software LITE art): snow on the high ridge.
 * One page, one view of the ridge peaks: the same frame with the snow off (line pinned above the peaks) and on at its sunny and
 * fresh-snow heights (an A/B without page-load variance), shots to docs/shots; the shaders compile (no WebGL errors), the uniform
 * is live, rain brings the line down, and ?snow=0 leaves three's chunks untouched. SwiftShader renders it: colours, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Snow = { u: { x: number; y: number; z: number; w: number }; force(line: number | null): void; frost(k: number): void };
const PEAK = { x: -725, z: -650 }; // the ridge top on the seeds tried (~196–202 m)

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return { browser, page, errors };
}

/** Walk the player to a spot below the peak (terrain streams around the player) and frame the peak from there. */
const goRidge = (page: import('@playwright/test').Page) =>
  page.evaluate((pk) => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    const p = tf.state.player.position;
    p.x = pk.x + 150; p.z = pk.z + 170; p.y = tf.heightAt(p.x, p.z) + 0.1;
    return { mapId: tf.state.mapId, worldV: tf.state.worldV, peakY: tf.heightAt(pk.x, pk.z), standY: p.y };
  }, PEAK);

const view = (page: import('@playwright/test').Page, tod: number, weather: string) =>
  page.evaluate(([tt, w, pk]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.timeOfDay = tt;
    tf.state.weather = w;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    // the «Stone Ridge» region title card covers the peak: hide its box
    for (const e of document.querySelectorAll('h1,h2,h3,div,b,strong')) if (e.children.length === 0 && /^(Stone Ridge|Каменный хребет)$/.test(e.textContent ?? '')) { const box = e.parentElement; if (box) box.style.display = 'none'; }
    const p = tf.state.player.position;
    const k = pk as { x: number; z: number };
    tf.camAt([p.x + 30, p.y + 28, p.z + 40], [k.x, tf.heightAt(k.x, k.z) - 25, k.z]);
  }, [tod, weather, PEAK] as const);

test('GFX-SNOWLINE: snow on the ridge, line drops in rain, ?snow=0 off', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  await page.waitForTimeout(4000); // sky and far terrain settle
  // from the home camp: the ridge ~1 km away, default line (a fresh page starts mid-way)
  for (const [tag, line] of [['camp-off', 999], ['camp', 158]] as const) {
    await page.evaluate(([l, pk]) => {
      const s = (window as unknown as { __tfSnow: Snow }).__tfSnow; s.force(l as number); s.frost(0);
      const tf = (window as unknown as { __tf: TF }).__tf;
      tf.state.timeOfDay = 0.45; tf.state.weather = 'clear';
      document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
      document.getElementById('tutSkip')?.click();
      const k = pk as { x: number; z: number };
      const p = tf.state.player.position;
      tf.camAt([p.x + 8, p.y + 14, p.z + 8], [k.x, tf.heightAt(k.x, k.z) - 40, k.z]);
    }, [line, PEAK] as const);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `docs/shots/liveops-snowline-${tag}-956x440.png` });
  }
  const where = await goRidge(page);
  await view(page, 0.45, 'clear');
  await page.waitForTimeout(6000); // terrain chunks around the new spot
  for (const [tag, line] of [['off', 999], ['sunny', 172], ['fresh', 132]] as const) {
    await page.evaluate((l) => { const s = (window as unknown as { __tfSnow: Snow }).__tfSnow; s.force(l); s.frost(0); }, line);
    await view(page, 0.45, 'clear');
    await page.waitForTimeout(700);
    await page.screenshot({ path: `docs/shots/liveops-snowline-${tag}-956x440.png` });
  }
  // the weather drives the line: free it, let it rain for a few seconds
  await page.evaluate(() => { const s = (window as unknown as { __tfSnow: Snow }).__tfSnow; s.force(170); s.force(null); });
  await view(page, 0.45, 'rain');
  await page.waitForTimeout(6000);
  const rain = await page.evaluate(() => ({ ...(window as unknown as { __tfSnow: Snow }).__tfSnow.u }));
  await browser.close();

  const off = await open('?gpu=1&world=2&snow=0');
  const offState = await off.page.evaluate(() => ({ snow: !!(window as unknown as { __tfSnow?: unknown }).__tfSnow }));
  await off.browser.close();
  console.log('[GFX-SNOWLINE]', JSON.stringify({ where, rain, offState, errors }));
  expect(errors).toEqual([]);
  expect(rain.w).toBe(1);
  expect(rain.x).toBeLessThan(170);
  expect(offState.snow).toBe(false);
});
