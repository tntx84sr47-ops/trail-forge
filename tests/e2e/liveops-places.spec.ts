import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-PLACES L1–L4 at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world, Moontrail): every Moontrail
 * discovery (lake country, Hay Meadow, Old pinewood, Stone Ridge) seen from the land side toward the water (or the road), shots to docs/shots; the jetty also hidden / shown on
 * the same page; then the six Warm Coast places on a Florida world (L4, none of the Moontrail ones there). Shaders compile;
 * only landmarks near the camera are drawn; ?places=0 adds nothing. SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type S = { id: string; art: string; x: number; z: number; yaw: number; reach: boolean; water: { d: number } | null };
type LD = { spots: S[]; hidden: boolean; shown: number };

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

const look = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((lid) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = (window as unknown as { __tfPlaces: LD }).__tfPlaces.spots.find((q) => q.id === lid)!;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click(); // a story cutscene
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.6;
    tf.state.weather = 'clear';
    const dx = Math.sin(s.yaw), dz = Math.cos(s.yaw), sx = dz, sz = -dx;
    const far = s.art === 'fallen_oak' || s.art === 'echo_bowl' || s.art === 'pine_arch' || s.art === 'bridge_pier' || s.art === 'resin_pine' || s.art === 'woodpecker_snag' ? 12 : s.art === 'jetty' || s.art === 'paddock' ? 11 : s.art === 'mooring' || s.art === 'sunset_rock' || s.art === 'flower_picnic' ? 9 : s.art === 'long_table' || s.art === 'reed_hide' || s.art === 'gateposts' || s.art === 'memory_stone' ? 8 : 6;
    const ex = s.x - dx * far + sx * far * 0.45, ez = s.z - dz * far + sz * far * 0.45;
    const p = tf.state.player.position;
    p.x = ex - dx * 25; p.z = ez - dz * 25; p.y = tf.heightAt(p.x, p.z) + 0.1; // hero out of the frame, behind the camera
    const ty = tf.heightAt(s.x, s.z);
    tf.camAt([ex, tf.heightAt(ex, ez) + far * 0.42 + 1.2, ez], [s.x + dx * (far * 0.25), ty + 0.6, s.z + dz * (far * 0.25)]);
    return { id: s.id, reach: s.reach, water: s.water };
  }, id);

test('GFX-PLACES L1–L4: every discovery on both maps gets its landmark', async () => {
  test.setTimeout(1_100_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const info = await page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfPlaces: LD }).__tfPlaces)) as LD);
  const seen: unknown[] = [];
  const shown: Record<string, number> = {};
  for (const s of info.spots) {
    seen.push(await look(page, s.id));
    await page.waitForTimeout(4500);
    if (s.art === 'jetty') {
      await page.evaluate(() => { (window as unknown as { __tfPlaces: LD }).__tfPlaces.hidden = true; });
      await look(page, s.id);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `docs/shots/liveops-places-${s.id}-off-956x440.png` });
      await page.evaluate(() => { (window as unknown as { __tfPlaces: LD }).__tfPlaces.hidden = false; });
      await look(page, s.id);
      await page.waitForTimeout(700);
    }
    await page.screenshot({ path: `docs/shots/liveops-places-${s.id}-956x440.png` });
    shown[s.id] = await page.evaluate(() => (window as unknown as { __tfPlaces: LD }).__tfPlaces.shown);
  }
  await browser.close();

  const off = await open('?gpu=1&world=2&places=0');
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfPlaces?: unknown }).__tfPlaces);
  await off.browser.close();
  const fl = await open('?gpu=1&world=2');
  await fl.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
  await fl.page.waitForTimeout(4000);
  const flIds = await fl.page.evaluate(() => (window as unknown as { __tfPlaces: LD }).__tfPlaces.spots.map((s) => s.id));
  // L4: the Warm Coast places on the Florida world
  for (const id of flIds) {
    seen.push(await look(fl.page, id));
    await fl.page.waitForTimeout(4500);
    await fl.page.screenshot({ path: `docs/shots/liveops-places-${id}-956x440.png` });
    shown[id] = await fl.page.evaluate(() => (window as unknown as { __tfPlaces: LD }).__tfPlaces.shown);
  }
  errors.push(...fl.errors);
  await fl.browser.close();
  console.log('[GFX-PLACES]', JSON.stringify({ n: info.spots.length, seen, shown, offState, flIds, errors }));
  expect(errors).toEqual([]);
  expect(info.spots.map((s) => s.id).sort()).toEqual([
    'alpine_bench', 'boris_measure', 'butterfly_hollow', 'camp_fern_circle', 'fern_pool', 'fisher_jetty', 'glade_memory', 'greta_paddock', 'hay_bales', 'lake_view',
    'marta_table', 'moon_picnic', 'old_bridge_end', 'old_carpenter_stones', 'old_gatepost', 'old_mooring', 'pine_arch', 'quartz_outcrop', 'quiet_pebbles', 'reed_hide',
    'resin_tree', 'ridge_snowline', 'rock_echo', 'saveliy_bench', 'stormfallen_oak', 'sunset_rock', 'switchback_view', 'wildflower_strip', 'woodpecker_log',
  ]);
  for (const v of Object.values(shown)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(6); } // within draw distance; the frustum culls the ones out of view
  expect(offState).toBe(false);
  expect(flIds.sort()).toEqual(['karst_window', 'mangrove_window', 'old_buoy', 'rosa_bird_hide', 'salt_grass', 'shell_beach']); // L4, and no Moontrail place on Florida
});
