import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W105 PUDDLES-V1 in the real client: on the family's v1 world, after rain, puddles stand in the low flat hollows
 * round the camp and in the villages (window.__tfPuddles), on the drawn ground; walking through one splashes and leaves
 * wet prints (W104) on v1 too. 956x440 touch, SwiftShader (not an iPhone). Wetness set directly (rates are unit-tested).
 * Shot: docs/shots/world-w105-puddles-v1-956x440.png (puddles near the camp).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PD = { stats: { sites: number; shown: number; splashes: number; sample: { x: number; z: number; fill: number; yaw: number }[] }; setWet(w: number): void };
type TR = { wetPrint: number };

test('v1 family world: puddles round the camp, splashes and wet prints', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPuddles?: PD }).__tfPuddles?.stats.sites ?? 0) > 0 && !!(window as unknown as { __tfTracks?: TR }).__tfTracks, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pd = (window as unknown as { __tfPuddles: PD }).__tfPuddles;
    const tr = (window as unknown as { __tfTracks: TR }).__tfTracks;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.45; }, 100);
    pd.setWet(1);
    await new Promise((res) => setTimeout(res, 1500));
    const shown = pd.stats.shown;
    const p = tf.state.player.position;
    const q = [...pd.stats.sample].map((s) => ({ ...s, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d).find((s) => s.d > 8)!;
    tf.state.player.mounted = false;
    const ux = Math.sin(q.yaw), uz = Math.cos(q.yaw);
    const b0 = { s: pd.stats.splashes, w: tr.wetPrint };
    for (let s = -4; s <= 7; s += 0.25) {
      p.x = q.x + ux * s; p.z = q.z + uz * s; p.y = tf.heightAt(p.x, p.z) + 0.05;
      tf.state.player.yaw = Math.atan2(ux, uz);
      await new Promise((res) => setTimeout(res, 70));
    }
    const mid = { splashes: pd.stats.splashes - b0.s, wet: tr.wetPrint - b0.w };
    // send the hero (and followers) off, look low at the puddle from the side
    p.x = q.x - uz * 30; p.z = q.z + ux * 30;
    await new Promise((res) => setTimeout(res, 2500));
    const y = tf.heightAt(q.x, q.z);
    tf.camAt([q.x + uz * 4 - ux * 3, y + 2.2, q.z - ux * 4 - uz * 3], [q.x - uz * 4 + ux * 2, y + 0.4, q.z + ux * 4 + uz * 2]);
    await new Promise((res) => setTimeout(res, 1500));
    return { shown, q, mid, sites: pd.stats.sites };
  });
  await page.screenshot({ path: 'docs/shots/world-w105-puddles-v1-956x440.png' });
  console.log('W105', JSON.stringify(r));
  expect(r.sites).toBeGreaterThan(10);
  expect(r.shown).toBeGreaterThan(3);
  expect(r.mid.splashes).toBeGreaterThan(0);
  expect(r.mid.wet).toBeGreaterThanOrEqual(3);
  await browser.close();
});
