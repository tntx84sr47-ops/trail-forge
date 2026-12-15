import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W104 WET-STEPS in the real client: after the rain (puddles still full, ground dry: no mud), the hero walks along
 * the road straight through a puddle. The step into it splashes (window.__tfPuddles.stats.splashes, drops in the air)
 * and the steps after it on the dry road leave dark wet prints (window.__tfTracks.wetPrint), which dry off later.
 * 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w104-wet-steps-956x440.png (the puddle and the
 * wet prints leading away from it).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type PD = { stats: { sites: number; shown: number; splashes: number; drops: number; sample: { x: number; z: number; fill: number; yaw: number }[] }; setWet(w: number): void };
type TR = { wetPrint: number; splashes: number; prints: number; dry: number };

test('a step into a puddle splashes; wet prints lead away from it', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=2&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfPuddles?: PD }).__tfPuddles?.stats.sites ?? 0) > 0 && !!(window as unknown as { __tfTracks?: TR }).__tfTracks, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const pd = (window as unknown as { __tfPuddles: PD }).__tfPuddles;
    const tr = (window as unknown as { __tfTracks: TR }).__tfTracks;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.45; }, 100);
    pd.setWet(1); // just after a long rain: the puddles are full, the (fast-drying) mud is not the point here
    await new Promise((res) => setTimeout(res, 1200));
    const p = tf.state.player.position;
    const q = [...pd.stats.sample].map((s) => ({ ...s, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d).find((s) => s.d > 25)!;
    tf.state.player.mounted = false;
    // walk along the road (the puddle's long axis) from 4 m before it to 7 m past it, 0.25 m per 70 ms (~3.5 m/s)
    const ux = Math.sin(q.yaw), uz = Math.cos(q.yaw);
    const before = { splashes: pd.stats.splashes, wet: tr.wetPrint };
    for (let s = -4; s <= 7; s += 0.25) {
      p.x = q.x + ux * s; p.z = q.z + uz * s; p.y = tf.heightAt(p.x, p.z) + 0.05;
      tf.state.player.yaw = Math.atan2(ux, uz);
      await new Promise((res) => setTimeout(res, 70));
    }
    const mid = { splashes: pd.stats.splashes - before.splashes, wet: tr.wetPrint - before.wet, drops: pd.stats.drops };
    // send the hero (and the family / horse following it) 30 m off, then look down on the path: the puddle, the prints out of it
    p.x = q.x - uz * 30; p.z = q.z + ux * 30;
    await new Promise((res) => setTimeout(res, 2500));
    const y = tf.heightAt(q.x, q.z);
    const mx = q.x + ux * 3, mz = q.z + uz * 3;
    tf.camAt([mx + uz * 2.6 - ux * 2.2, y + 3.4, mz - ux * 2.6 - uz * 2.2], [mx + ux * 1.2, y - 0.3, mz + uz * 1.2]);
    await new Promise((res) => setTimeout(res, 1500));
    return { q, mid };
  });
  await page.screenshot({ path: 'docs/shots/world-w104-wet-steps-956x440.png' });
  console.log('W104', JSON.stringify(r));
  expect(r.mid.splashes).toBeGreaterThan(0);
  expect(r.mid.wet).toBeGreaterThanOrEqual(3);
  await browser.close();
});
