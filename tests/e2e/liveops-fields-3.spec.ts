import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FIELDS-3 at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): trampled trails in the Meadow
 * crops. The hero stepping into the wheat flattens it at once (the live stamp from the player position); then a winding
 * lane through the wheat is seen from the walker's camera with the trails off / on on the same page (shots to docs/shots).
 * Shaders compile (vertex texture fetch in the ear cards). SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type F = { x: number; z: number; yaw: number; len: number; wid: number; crop: string };
type FD = { fields: F[]; trample: boolean; trampled: boolean };
type W = { __tf: TF; __tfFields: FD; __tfFieldsTrample(x0: number, z0: number, x1: number, z1: number): void };

test('GFX-FIELDS-3: the hero leaves a trampled lane through the wheat', async () => {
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

  const before = await page.evaluate(() => (window as unknown as W).__tfFields.trampled);
  // the hero walks into the middle of the nearest wheat field
  const wf = await page.evaluate(() => {
    const w = window as unknown as W;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const f = w.__tfFields.fields.find((q) => q.crop === 'wheat') ?? w.__tfFields.fields[0]!;
    const p = w.__tf.state.player.position;
    p.x = f.x; p.z = f.z; p.y = w.__tf.heightAt(f.x, f.z) + 0.05;
    return f;
  });
  await page.waitForTimeout(2500);
  const live = await page.evaluate(() => (window as unknown as W).__tfFields.trampled);

  const look = () => page.evaluate((f) => {
    const w = window as unknown as W;
    const tf = w.__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.6;
    tf.state.weather = 'clear';
    const ax = Math.sin(f.yaw), az = Math.cos(f.yaw), bx = az, bz = -ax;
    const P = (u: number, v: number) => ({ x: f.x + ax * u + bx * v, z: f.z + az * u + bz * v });
    // the hero has walked in from the near long side and wandered along the field
    const a = P(-f.len * 0.3, -f.wid / 2 - 2), b = P(-f.len * 0.2, -f.wid * 0.1), c = P(0, f.wid * 0.15), d = P(f.len * 0.3, -f.wid * 0.05);
    w.__tfFieldsTrample(a.x, a.z, b.x, b.z);
    w.__tfFieldsTrample(b.x, b.z, c.x, c.z);
    w.__tfFieldsTrample(c.x, c.z, d.x, d.z);
    const p = tf.state.player.position;
    p.x = d.x; p.z = d.z; p.y = tf.heightAt(d.x, d.z) + 0.05;
    const e = P(-f.len * 0.42, -f.wid / 2 - 7);
    tf.camAt([e.x, tf.heightAt(e.x, e.z) + 6.5, e.z], [c.x, tf.heightAt(c.x, c.z) + 0.6, c.z]);
  }, wf);
  await look();
  await page.waitForTimeout(5000);
  for (const [v, on] of [['off', false], ['on', true]] as const) {
    await page.evaluate((o) => { (window as unknown as W).__tfFields.trample = o; }, on);
    await look();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `docs/shots/liveops-fields3-lane-${v}-956x440.png` });
  }
  await browser.close();
  console.log('[GFX-FIELDS-3]', JSON.stringify({ before, live, wf, errors }));
  expect(errors).toEqual([]);
  expect(before).toBe(false);
  expect(live).toBe(true);
});
