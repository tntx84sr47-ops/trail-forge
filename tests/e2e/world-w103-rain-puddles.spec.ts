import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W103 RAIN-PUDDLES in the real client: on a v2 world in the rain, water collects in the low flat spots of the
 * roads near camp (window.__tfPuddles): puddles grow with the wetness, rings spread on the near ones while it rains,
 * and after the rain they dry out (shown → 0). 956x440 touch, SwiftShader (not an iPhone). The ground wetness is set
 * directly (setWet) instead of waiting 90 s of rain; the fill-up and drying rates are unit-tested.
 * Shot: docs/shots/world-w103-rain-puddles-956x440.png (puddles in the ruts of a road, rain rings).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PD = { stats: { sites: number; shown: number; rings: number; wet: number; sample: { x: number; z: number; fill: number }[] }; setWet(w: number): void };

test('rain puddles fill the road hollows, ring in the rain, dry after', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=2&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPuddles?: PD }).__tfPuddles?.stats.sites ?? 0) > 0, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const dry = await page.evaluate(() => (window as unknown as { __tfPuddles: PD }).__tfPuddles.stats.shown);
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pd = (window as unknown as { __tfPuddles: PD }).__tfPuddles;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = (window as unknown as { __w103w?: string }).__w103w ?? 'rain'; tf.state.timeOfDay = 0.45; }, 100);
    pd.setWet(1);
    await new Promise((res) => setTimeout(res, 1500));
    const s = pd.stats.sample;
    // a puddle 25+ m from the hero (clear of camp props): send the hero off and look low along the road at it
    const p = tf.state.player.position;
    const pick = [...s].map((q) => ({ ...q, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d);
    const near = pick.find((e) => e.d > 25) ?? pick[0]!;
    tf.state.player.mounted = false;
    p.x = near.x + 30; p.z = near.z + 30; p.y = tf.heightAt(p.x, p.z) + 0.3;
    await new Promise((res) => setTimeout(res, 1500));
    const y = tf.heightAt(near.x, near.z);
    tf.camAt([near.x + 3.6, y + 1.5, near.z + 2.5], [near.x - 6, y + 0.9, near.z - 4.2]); // aimed past it: the puddle sits in the lower third
    await new Promise((res) => setTimeout(res, 1500));
    return { near, shown: pd.stats.shown, rings: pd.stats.rings, wet: pd.stats.wet, sites: pd.stats.sites };
  });
  await page.screenshot({ path: 'docs/shots/world-w103-rain-puddles-956x440.png' });
  // after the rain: clear weather, the ground dries (set low wetness: the drying rate is unit-tested)
  const after = await page.evaluate(async () => {
    (window as unknown as { __w103w: string }).__w103w = 'clear';
    const pd = (window as unknown as { __tfPuddles: PD }).__tfPuddles;
    await new Promise((res) => setTimeout(res, 600));
    const rings = pd.stats.rings;
    pd.setWet(0);
    await new Promise((res) => setTimeout(res, 800));
    return { shown: pd.stats.shown, ringsAfterRain: rings };
  });
  console.log('W103', JSON.stringify({ dry, ...r, after }));
  expect(dry).toBe(0);
  expect(r.sites).toBeGreaterThan(100);
  expect(r.shown).toBeGreaterThan(3);
  expect(r.rings).toBeGreaterThan(0);
  expect(after.shown).toBe(0);
  await browser.close();
});
