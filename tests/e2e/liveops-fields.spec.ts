import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FIELDS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): the crop fields round the Meadow
 * village on the default (Moontrail) map. A raised look over the patchwork toward the windmill and a walker's look at the
 * edge of a wheat field, each with the fields hidden / shown on the same page (shots to docs/shots); shaders compile; none
 * on a Florida world; ?fields=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type FD = { fields: { x: number; z: number; yaw: number; len: number; wid: number; crop: string }[]; hidden: boolean };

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

/** 'over': 35 m up behind the village looking across the fields; 'edge': at the edge of the nearest wheat field. */
const look = (page: import('@playwright/test').Page, from: 'over' | 'edge') =>
  page.evaluate((f) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const fd = (window as unknown as { __tfFields: FD }).__tfFields;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.62; // afternoon light across the crops
    tf.state.weather = 'clear';
    const vx = -290, vz = 155; // Meadow village centre (world-map.json)
    let cx = 0, cz = 0;
    for (const q of fd.fields) { cx += q.x; cz += q.z; }
    cx /= fd.fields.length; cz /= fd.fields.length;
    const p = tf.state.player.position;
    if (f === 'over') {
      const dx = cx - vx, dz = cz - vz, l = Math.hypot(dx, dz) || 1;
      p.x = vx - (dx / l) * 20; p.z = vz - (dz / l) * 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
      tf.camAt([p.x, p.y + 35, p.z], [cx, tf.heightAt(cx, cz), cz]);
      return { cx, cz };
    }
    const w = fd.fields.find((q) => q.crop === 'wheat') ?? fd.fields[0]!;
    const ax = Math.sin(w.yaw), az = Math.cos(w.yaw);
    // stand 6 m outside the middle of a long side, look along the field
    const ox = az * (w.wid / 2 + 6), oz = -ax * (w.wid / 2 + 6);
    p.x = w.x + ox; p.z = w.z + oz; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([p.x - ax * 14, p.y + 1.9, p.z - az * 14], [w.x + ax * 10, tf.heightAt(w.x, w.z) + 0.6, w.z + az * 10]);
    return { w };
  }, from);

test('GFX-FIELDS: crop patchwork round the Meadow village, Moontrail only, ?fields=0 off', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfFields: FD }).__tfFields)) as FD);
  const hide = (h: boolean) => page.evaluate((hh) => { (window as unknown as { __tfFields: FD }).__tfFields.hidden = hh; }, h);
  const shots: Record<string, unknown> = {};
  for (const from of ['over', 'edge'] as const) {
    shots[from] = await look(page, from);
    await page.waitForTimeout(6000);
    for (const [v, h] of [['off', true], ['on', false]] as const) {
      await hide(h);
      await look(page, from);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `docs/shots/liveops-fields-${from}-${v}-956x440.png` });
    }
  }
  await browser.close();

  const off = await open('?gpu=1&world=2&fields=0');
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfFields?: unknown }).__tfFields);
  await off.browser.close();
  const fl = await open('?gpu=1&world=2');
  await fl.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
  await fl.page.waitForTimeout(4000);
  const flN = await fl.page.evaluate(() => (window as unknown as { __tfFields: FD }).__tfFields.fields.length);
  await fl.browser.close();
  console.log('[GFX-FIELDS]', JSON.stringify({ n: info0.fields.length, crops: info0.fields.map((f) => f.crop), shots, offState, flN, errors }));
  expect(errors).toEqual([]);
  expect(info0.fields.length).toBeGreaterThan(6);
  expect(offState).toBe(false);
  expect(flN).toBe(0);
});
