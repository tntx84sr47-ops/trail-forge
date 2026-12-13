import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-1 film grade at 956x440 on the iPhone path: iPhone user agent (composer off, as on the phone) + ?gpu=1 (no software
 * LITE art). The same camp view at noon and at dusk with the grade (default) and without (?grade=0): CustomToneMapping is
 * active, the draw-call count is identical (±3 for streaming between two page loads), and four shots go to docs/shots for a
 * side-by-side look. SwiftShader renders it: colours are right, speed is not a phone claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; sceneInfo(): any; command(c: unknown): void; camAt(eye: number[], at: number[]): void; goCamp(): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function shot(query: string, tod: number, file: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.goCamp();
    tf.command({ type: 'setQuality', q: 'high' });
  });
  await page.waitForTimeout(2000);
  const place = (t: number) =>
    page.evaluate((tt) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      tf.state.timeOfDay = tt;
      tf.state.weather = 'clear';
      document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
      const p = tf.state.player.position;
      tf.camAt([p.x + 2, p.y + 7, p.z + 16], [p.x - 2, p.y + 1, p.z - 14]);
    }, t);
  await place(tod);
  await page.waitForTimeout(2500);
  await place(tod);
  const si = await page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.sceneInfo();
    return { toneMapping: s.toneMapping, drawCalls: s.drawCalls, filter: (document.querySelector('canvas') as HTMLCanvasElement).style.filter };
  });
  await page.screenshot({ path: file });
  await browser.close();
  return si;
}

test('GFX-1: film grade on the iPhone path — CustomToneMapping on, same draw calls, before/after shots', async () => {
  test.setTimeout(400_000);
  const onNoon = await shot('?gpu=1', 0.5, 'docs/shots/gfx1-grade-noon-on-956x440.png');
  const offNoon = await shot('?gpu=1&grade=0', 0.5, 'docs/shots/gfx1-grade-noon-off-956x440.png');
  const onDusk = await shot('?gpu=1', 0.735, 'docs/shots/gfx1-grade-dusk-on-956x440.png');
  const offDusk = await shot('?gpu=1&grade=0', 0.735, 'docs/shots/gfx1-grade-dusk-off-956x440.png');
  console.log('[GFX-1]', JSON.stringify({ onNoon, offNoon, onDusk, offDusk }));
  expect(onNoon.toneMapping).toBe(5); // THREE.CustomToneMapping
  expect(offNoon.toneMapping).toBe(4); // THREE.ACESFilmicToneMapping
  // the grade replaces the CSS contrast filter on the phone canvas (one compositor filter less)
  expect(onNoon.filter).toBe('');
  expect(Math.abs(onNoon.drawCalls - offNoon.drawCalls)).toBeLessThanOrEqual(3);
  expect(Math.abs(onDusk.drawCalls - offDusk.drawCalls)).toBeLessThanOrEqual(3);
});
