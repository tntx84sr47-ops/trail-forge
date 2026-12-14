import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-LIGHTHOUSE at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): a new Florida world gets the
 * striped Warm Coast lighthouse beside the surf story lantern. Same camera by day (tower, lamp off), at night (lamp + beams)
 * and in fog by day (lamp on in poor visibility), each with the lighthouse hidden / shown (shots to docs/shots); shaders
 * compile, no tower on the default map, ?lighthouse=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void; tick(dt: number): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Site = { x: number; y: number; z: number; face: number };
type LH = { site: Site | null; lamp: number; target: number; flash: number; yaw: number; built: boolean; force: { lamp?: number; yaw?: number } | null; hidden: boolean };

async function open(query: string, florida: boolean) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  if (florida) {
    await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
    await page.waitForTimeout(3500);
  }
  await page.waitForTimeout(2000);
  return { browser, page, errors };
}

/** Put the player 60 m inland of the tower and look at it from a low eye, at a pinned time and weather. */
const look = (page: import('@playwright/test').Page, tod: number, weather: string, yaw: number | null) =>
  page.evaluate(([t, w, y]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const lh = (window as unknown as { __tfLighthouse: LH }).__tfLighthouse;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = t;
    tf.state.weather = w;
    // SwiftShader runs a few FPS, so the 3 s lamp ease takes long in game time: pin the lamp to its target for the shots
    lh.force = y === null ? null : { yaw: y as number, lamp: lh.target };
    const s = lh.site!;
    const p = tf.state.player.position;
    // stand on the lantern side (the door faces it), 60 m out
    p.x = s.x + Math.sin(s.face) * 60; p.z = s.z + Math.cos(s.face) * 60; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([p.x, p.y + 4, p.z], [s.x, s.y + 13, s.z]);
    return { s, p: { x: p.x, y: p.y, z: p.z } };
  }, [tod, weather, yaw] as const);

test('GFX-LIGHTHOUSE: striped tower by the surf lantern on Florida, lamp + beams at night and in fog, ?lighthouse=0 off', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2', true);
  const lh0 = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfLighthouse?: LH }).__tfLighthouse ?? null)) as LH | null);
  const shots: Record<string, unknown> = {};
  const hide = (h: boolean) => page.evaluate((hh) => { (window as unknown as { __tfLighthouse: LH }).__tfLighthouse.hidden = hh; }, h);
    for (const [tag, tod, w] of [['day', 0.42, 'clear'], ['night', 0.93, 'clear'], ['fog', 0.42, 'fog']] as const) {
    shots[tag] = await look(page, tod, w, null);
    await page.waitForTimeout(tag === 'day' ? 6000 : 4500); // terrain streams in; lamp eases (3 s)
    const site = lh0!.site!;
    await look(page, tod, w, site.face + 0.5);
    await page.waitForTimeout(800);
    shots[tag + 'Info'] = await page.evaluate(() => ({ ...(window as unknown as { __tfLighthouse: LH }).__tfLighthouse, site: 0 }));
    for (const [v, h] of [['off', true], ['on', false]] as const) {
      await hide(h);
      await look(page, tod, w, site.face + 0.5);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `docs/shots/liveops-lighthouse-${tag}-${v}-956x440.png` });
    }
  }
  // the flash: a beam pointed straight at the camera lights the glass up
  await look(page, 0.93, 'clear', lh0!.site!.face - Math.PI / 2);
  await page.waitForTimeout(800);
  const flash = await page.evaluate(() => (window as unknown as { __tfLighthouse: LH }).__tfLighthouse.flash);
  await page.screenshot({ path: 'docs/shots/liveops-lighthouse-flash-956x440.png' });
  await browser.close();

  const off = await open('?gpu=1&world=2&lighthouse=0', true);
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfLighthouse?: unknown }).__tfLighthouse);
  await off.browser.close();

  const home = await open('?gpu=1&world=2', false);
  const homeInfo = await home.page.evaluate(() => ({ ...(window as unknown as { __tfLighthouse: LH }).__tfLighthouse }));
  await home.browser.close();
  console.log('[GFX-LIGHTHOUSE]', JSON.stringify({ site: lh0?.site, shots, flash, offState, home: { site: homeInfo.site, built: homeInfo.built }, errors }));
  expect(errors).toEqual([]);
  expect(lh0?.site).toBeTruthy();
  const day = shots.dayInfo as LH, night = shots.nightInfo as LH, fog = shots.fogInfo as LH;
  expect(day.built).toBe(true);
  expect(day.lamp).toBeLessThan(0.05);
  expect(day.target).toBeLessThan(0.05);
  expect(night.target).toBeGreaterThan(0.9);
  expect(fog.target).toBeGreaterThan(0.9);
  expect(night.lamp).toBeGreaterThan(0.9);
  expect(flash).toBeGreaterThan(0.6);
  expect(offState).toBe(false);
  expect(homeInfo.site).toBeNull();
  expect(homeInfo.built).toBe(false);
});
