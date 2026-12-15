import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FIELDS-2 at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): harvest life on the Meadow
 * fields. Three looks, each A/B on the same page (shots to docs/shots): the stooks on the nearest stubble field (stooks
 * hidden / shown), poppies and cornflowers at a wheat edge (weeds off / on), and the player wading into the wheat (stalks
 * still / parting). Shaders compile. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type F = { x: number; z: number; yaw: number; len: number; wid: number; crop: string };
type FD = { fields: F[]; stooks: number; ears: number; showStooks: boolean; flowers: boolean; part: boolean };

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

type View = 'stooks' | 'weeds' | 'wade';
const look = (page: import('@playwright/test').Page, view: View) =>
  page.evaluate((v) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const fd = (window as unknown as { __tfFields: FD }).__tfFields;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.64; // late afternoon, low light along the rows
    tf.state.weather = 'clear';
    const p = tf.state.player.position;
    const pick = (crop: string) => fd.fields.find((q) => q.crop === crop) ?? fd.fields[0]!;
    const w = pick(v === 'stooks' ? 'stubble' : 'wheat');
    const ax = Math.sin(w.yaw), az = Math.cos(w.yaw); // along the field
    const bx = az, bz = -ax; // across, toward +v
    const g = (x: number, z: number) => tf.heightAt(x, z);
    if (v === 'stooks') {
      // stand off a corner of the stubble and look down the rows of stooks
      const ex = w.x - ax * (w.len / 2 + 6) + bx * (w.wid / 2 + 4), ez = w.z - az * (w.len / 2 + 6) + bz * (w.wid / 2 + 4);
      p.x = ex - ax * 30; p.z = ez - az * 30; p.y = g(p.x, p.z) + 0.1; // player out of the frame
      tf.camAt([ex, g(ex, ez) + 2.6, ez], [w.x + ax * 4, g(w.x, w.z) + 0.4, w.z + az * 4]);
      return { w, ex, ez };
    }
    // the middle of a long side (v = -wid/2)
    const sx = w.x - bx * (w.wid / 2), sz = w.z - bz * (w.wid / 2);
    if (v === 'weeds') {
      p.x = sx - bx * 30; p.z = sz - bz * 30; p.y = g(p.x, p.z) + 0.1;
      const ex = sx - bx * 2.2 - ax * 2.5, ez = sz - bz * 2.2 - az * 2.5;
      tf.camAt([ex, g(ex, ez) + 2.4, ez], [sx + bx * 2.0 + ax * 2.5, g(sx, sz) + 0.9, sz + bz * 2.0 + az * 2.5]);
      return { w };
    }
    // wade: the player half a metre into the wheat, seen from the headland behind
    p.x = sx + bx * 0.5; p.z = sz + bz * 0.5; p.y = g(p.x, p.z) + 0.05;
    const ex = sx - bx * 2.6 - ax * 1.6, ez = sz - bz * 2.6 - az * 1.6;
    tf.camAt([ex, g(ex, ez) + 2.9, ez], [p.x, p.y + 0.6, p.z]);
    return { w, p: [p.x, p.z] };
  }, view);

test('GFX-FIELDS-2: stooks, field weeds and parting stalks on the Meadow fields', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfFields: FD }).__tfFields)) as FD);
  const set = (k: 'showStooks' | 'flowers' | 'part', on: boolean) => page.evaluate(([kk, o]) => { ((window as unknown as { __tfFields: Record<string, unknown> }).__tfFields)[kk as string] = o; }, [k, on] as const);
  const key = { stooks: 'showStooks', weeds: 'flowers', wade: 'part' } as const;
  const shots: Record<string, unknown> = {};
  for (const view of ['stooks', 'weeds', 'wade'] as const) {
    shots[view] = await look(page, view);
    await page.waitForTimeout(6000);
    for (const [v, on] of [['off', false], ['on', true]] as const) {
      await set(key[view], on);
      await look(page, view);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `docs/shots/liveops-fields2-${view}-${v}-956x440.png` });
    }
  }
  await browser.close();
  console.log('[GFX-FIELDS-2]', JSON.stringify({ n: info0.fields.length, stooks: info0.stooks, ears: info0.ears, crops: info0.fields.map((f) => f.crop), shots, errors }));
  expect(errors).toEqual([]);
  expect(info0.stooks).toBeGreaterThan(6);
  expect(info0.flowers && info0.part && info0.showStooks).toBe(true);
});
