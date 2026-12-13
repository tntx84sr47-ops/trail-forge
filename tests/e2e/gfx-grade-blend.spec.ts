import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-2 at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1 = no software LITE art): the #tf-grade time-of-day
 * overlay blends with soft-light while the film grade is on, so blue hour is no longer a lavender fog. Same camp view at dusk,
 * night and in rain with the blend (default) and without (?gradeblend=0); pixel stats come from the screenshot itself.
 * SwiftShader renders it: colours are right, speed is not a phone claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; sceneInfo(): any; command(c: unknown): void; camAt(eye: number[], at: number[]): void; goCamp(): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const SCENES = [
  { name: 'dusk', tod: 0.735, weather: 'clear' },
  { name: 'night', tod: 0.9, weather: 'clear' },
  { name: 'rain', tod: 0.55, weather: 'rain' },
];

async function run(query: string, tag: string) {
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
  const out: Record<string, { blend: string; shown: boolean; drawCalls: number; mean: number; std: number; sat: number }> = {};
  for (const sc of SCENES) {
    const place = () =>
      page.evaluate((s) => {
        const tf = (window as unknown as { __tf: TF }).__tf;
        tf.state.timeOfDay = s.tod;
        tf.state.weather = s.weather;
        document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,.pwa-hint,#pwaHint').forEach((e) => e.remove());
        const p = tf.state.player.position;
        tf.camAt([p.x + 2, p.y + 7, p.z + 16], [p.x - 2, p.y + 1, p.z - 14]);
      }, sc);
    await place();
    await page.waitForTimeout(2500);
    await place();
    await page.waitForTimeout(300);
    const buf = await page.screenshot({ path: `docs/shots/gfx2-blend-${sc.name}-${tag}-956x440.png` });
    out[sc.name] = await page.evaluate(async (b64) => {
      const g = document.getElementById('tf-grade') as HTMLElement | null;
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d')!;
      x.drawImage(img, 0, 0);
      // the 3D view only: skip the HUD bands at the top and bottom
      const d = x.getImageData(0, 90, c.width, c.height - 170).data;
      let s = 0, s2 = 0, sat = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) {
        const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        s += l; s2 += l * l; sat += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); n++;
      }
      const m = s / n;
      return {
        blend: g ? getComputedStyle(g).mixBlendMode : 'none',
        shown: !!g && getComputedStyle(g).display !== 'none',
        drawCalls: (window as unknown as { __tf: TF }).__tf.sceneInfo().drawCalls,
        mean: +m.toFixed(1), std: +Math.sqrt(s2 / n - m * m).toFixed(1), sat: +(sat / n).toFixed(1),
      };
    }, buf.toString('base64'));
  }
  await browser.close();
  return out;
}

test('GFX-2: soft-light grade overlay on the iPhone path — no blue-hour haze, same draw calls', async () => {
  test.setTimeout(400_000);
  const on = await run('?gpu=1', 'on');
  const off = await run('?gpu=1&gradeblend=0', 'off');
  console.log('[GFX-2]', JSON.stringify({ on, off }));
  for (const sc of SCENES) {
    expect(on[sc.name].blend).toBe('soft-light');
    expect(off[sc.name].blend).toBe('normal');
    expect(Math.abs(on[sc.name].drawCalls - off[sc.name].drawCalls)).toBeLessThanOrEqual(3);
  }
  // blue hour: the overlay is on and strong; soft-light keeps contrast and colour instead of lifting everything to grey
  expect(on.dusk.shown).toBe(true);
  expect(on.dusk.std).toBeGreaterThan(off.dusk.std);
  expect(on.dusk.sat).toBeGreaterThan(off.dusk.sat);
  expect(on.dusk.mean).toBeLessThan(off.dusk.mean);
  // night stays readable for the kids: no crush to black
  expect(on.night.mean).toBeGreaterThan(off.night.mean * 0.8);
});
