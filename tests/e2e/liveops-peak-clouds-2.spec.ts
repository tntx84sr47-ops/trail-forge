import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-PEAK-CLOUDS-2 at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): storm caps on the Stone
 * Ridge light up. Same dusk camera from the ridge flank toward the top: storm cap with no lightning / an in-cloud glow
 * (pinned at its peak) / a ground strike (fx.flash); in plain rain no glow ever starts. Shots to docs/shots.
 * SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void; strike(): void; flashLevel(): number }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PC = { summits: { x: number; y: number; z: number }[]; amount: number; force: string | null; glow: number; glows: number; glowAt: { x: number; y: number; z: number } | null; glowForce: number | null };

test('GFX-PEAK-CLOUDS-2: storm caps glow from inside and light up with a strike; never in plain rain', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + '?gpu=1&world=2', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.waitForTimeout(2500);

  const look = (weather: string, glowForce: number | null) => page.evaluate(([w, g]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pc = (window as unknown as { __tfPeakClouds: PC }).__tfPeakClouds;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.8; // dusk: in-cloud lightning reads best against a dim sky
    tf.state.weather = w;
    pc.force = w as string;
    pc.glowForce = g as number | null;
    const top = pc.summits[0]!;
    const p = tf.state.player.position;
    p.x = top.x + 330; p.z = top.z + 380; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([p.x + 15, p.y + 15, p.z + 20], [top.x, top.y + 10, top.z]);
  }, [weather, glowForce] as const);
  const info = () => page.evaluate(() => { const i = (window as unknown as { __tfPeakClouds: PC }).__tfPeakClouds; return { glow: i.glow, glows: i.glows, glowAt: i.glowAt, amount: i.amount }; });

  // plain rain: caps grey, no in-cloud glow ever starts
  await look('rain', null);
  await page.waitForTimeout(12_000);
  const rain = await info();
  // storm: glows come every 4–12 s of game time
  await look('storm', null);
  let storm = await info();
  for (let i = 0; i < 30 && storm.glows === 0; i++) { await page.waitForTimeout(1000); storm = await info(); }
  for (const [tag, g] of [['quiet', 0], ['glow', 1]] as const) {
    await look('storm', g);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `docs/shots/liveops-peak-clouds-2-storm-${tag}-956x440.png` });
  }
  // a ground strike: every cap lights up for ~0.1 s (best effort at SwiftShader frame rates)
  await look('storm', 0);
  const flash = await page.evaluate(() => { const tf = (window as unknown as { __tf: TF }).__tf; tf.strike(); return tf.flashLevel(); });
  await page.screenshot({ path: 'docs/shots/liveops-peak-clouds-2-storm-strike-956x440.png' });
  await browser.close();
  console.log('[GFX-PEAK-CLOUDS-2]', JSON.stringify({ rain, storm, flash, errors }));
  expect(errors).toEqual([]);
  expect(rain.glows).toBe(0);
  expect(rain.glow).toBe(0);
  expect(storm.glows).toBeGreaterThan(0);
  expect(storm.glowAt).toBeTruthy();
  expect(flash).toBeGreaterThan(0.5);
});
