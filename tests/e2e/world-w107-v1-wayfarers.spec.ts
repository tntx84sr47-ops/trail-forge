import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W107 V1-WAYFARERS in the real client: on the family's v1 world a few villagers (the WQ4 traveller figure with
 * bundle and staff) walk the W106 footpaths between the villages and to the camp edge, rest there and walk back
 * (window.__tfTravel, v1: true). ?wayfarers=0 turns them off. 956x440 touch, SwiftShader (not an iPhone).
 * Shot: docs/shots/world-w107-v1-wayfarers-956x440.png (a walker on a footpath).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TV = { plans: number; shown: number; v1?: boolean; poses: { id: string; x: number; z: number; yaw: number; clip: string; at: string | null }[]; when(i: number, clip: string, at?: string): number | null };

test('v1 family world: wayfarers walk the footpaths', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfTravel?: TV }).__tfTravel?.plans ?? 0) >= 3, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const tv = (window as unknown as { __tfTravel: TV }).__tfTravel;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    // walker 0, 40 s after its rest in a village
    let t0 = 0;
    for (const v of st.villages) { const w = tv.when(0, 'idle', v.id); if (w !== null) { t0 = w + 40; break; } }
    let hold = t0;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.4; st.simTime = hold; hold += 0.1; }, 100);
    await new Promise((res) => setTimeout(res, 600));
    const q = tv.poses[0]!;
    // the hero steps aside (followers too), the camera looks at the walker from the side, a little ahead
    const p = st.player.position;
    p.x = q.x + Math.cos(q.yaw) * 30; p.z = q.z - Math.sin(q.yaw) * 30;
    await new Promise((res) => setTimeout(res, 2500));
    const q2 = tv.poses[0]!;
    const fx = Math.sin(q2.yaw), fz = Math.cos(q2.yaw);
    const ex = q2.x + fx * 6 - fz * 5, ez = q2.z + fz * 6 + fx * 5;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.6, ez], [q2.x, tf.heightAt(q2.x, q2.z) + 1, q2.z]);
    await new Promise((res) => setTimeout(res, 1500));
    const walking = tv.poses.filter((s) => s.clip === 'walk').length;
    // walking moves: 2 s later the walker is elsewhere
    const a = { ...tv.poses[0]! };
    await new Promise((res) => setTimeout(res, 2000));
    const b = tv.poses[0]!;
    return { plans: tv.plans, v1: tv.v1, shown: tv.shown, walking, clip: a.clip, moved: Math.hypot(b.x - a.x, b.z - a.z), ids: tv.poses.map((s) => s.id) };
  });
  await page.screenshot({ path: 'docs/shots/world-w107-v1-wayfarers-956x440.png' });
  console.log('W107', JSON.stringify(r));
  expect(r.v1).toBe(true);
  expect(r.plans).toBeGreaterThanOrEqual(3);
  // W138: the wood visitors (wv:…) walk with the footpath wayfarers; every other plan is a wayfarer
  expect(r.ids.filter((id) => !id.startsWith('wv:')).every((id) => id.startsWith('trav1:'))).toBe(true);
  expect(r.shown).toBeGreaterThanOrEqual(1);
  expect(r.clip).toBe('walk');
  expect(r.moved).toBeGreaterThan(0.1); // the test clock steps 0.1 s per (throttled) 100 ms tick; at SwiftShader's ~2 fps (W138: + the wood visitors) only a few ticks land in 2 s
  // off switch
  await page.goto(APP + '?world=1&jac=0&wayfarers=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tfTravel?: TV }).__tfTravel && !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { __tfTravel: TV }).__tfTravel.plans)).toBe(0);
  await browser.close();
});
