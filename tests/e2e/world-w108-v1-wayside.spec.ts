import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W108 V1-WAYSIDE in the real client: on the family's v1 world, springs and benches with a waymarker post stand
 * beside the W106 footpaths (window.__tfRoadside, ids rs1:…). Standing at one shows the WQ4 chips (🪧 the places each way
 * with metres, 💧 Drink / 🪑 Sit down); Drink brings thirst back up. A W107 wayfarer sits on a bench on the way.
 * ?wayside=0 off. 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w108-v1-wayside-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type RS = { sights: number; spots: { id: string; x: number; z: number; yaw: number; kind: string }[] };
type TV = { plans: number; poses: { id: string; x: number; z: number; clip: string; at: string | null }[]; when(i: number, clip: string, at?: string): number | null };

test('v1 family world: wayside springs and benches by the footpaths', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfRoadside?: RS }).__tfRoadside?.sights ?? 0) >= 5 && ((window as unknown as { __tfTravel?: TV }).__tfTravel?.plans ?? 0) >= 3, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  // 1) at a spring: the chips, and Drink
  const atSpring = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const rs = (window as unknown as { __tfRoadside: RS }).__tfRoadside;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
    const s = rs.spots.find((q) => q.kind === 'spring')!;
    st.player.mounted = false;
    st.player.position.x = s.x + Math.sin(s.yaw) * 1.2; st.player.position.z = s.z + Math.cos(s.yaw) * 1.2;
    st.vitals.thirst = 15;
    // hold the hero there (a follower or the intro can nudge them) until the chips show, up to 12 s
    for (let k = 0; k < 40 && document.getElementById('tf-rs-act')?.hidden !== false; k++) {
      st.player.mounted = false;
      st.player.position.x = s.x + Math.sin(s.yaw) * 1.2; st.player.position.z = s.z + Math.cos(s.yaw) * 1.2;
      await new Promise((res) => setTimeout(res, 300));
    }
    return { id: s.id, ids: rs.spots.map((q) => q.id), sign: document.getElementById('tf-rs-sign')?.textContent ?? '', act: document.getElementById('tf-rs-act')?.textContent ?? '', actShown: !document.getElementById('tf-rs-act')?.hidden };
  });
  expect(atSpring.ids.every((id) => id.startsWith('rs1:'))).toBe(true);
  expect(atSpring.actShown).toBe(true);
  expect(atSpring.act).toMatch(/Drink|Попить/);
  expect(atSpring.sign).toMatch(/\d+ (m|м)/);
  await page.locator('#tf-rs-act').tap();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.vitals.thirst)).toBeGreaterThan(60);
  // 2) a wayfarer sitting on a wayside bench, the hero beside it (the chips show): the shot
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const tv = (window as unknown as { __tfTravel: TV }).__tfTravel;
    const rs = (window as unknown as { __tfRoadside: RS }).__tfRoadside;
    const st = tf.state;
    let i = -1, t = 0;
    for (let k = 0; k < tv.plans; k++) { const w = tv.when(k, 'sit', 'rs1:'); if (w !== null) { i = k; t = w; break; } }
    let hold = t;
    setInterval(() => { st.simTime = hold; hold += 0.02; }, 100);
    await new Promise((res) => setTimeout(res, 800));
    const pose = tv.poses[i]!;
    const b = rs.spots.find((q) => q.id === pose.at)!;
    // the hero on the far side of the post (the chips show), the camera from the path side, looking at the bench
    st.player.position.x = b.x - Math.sin(b.yaw) * 1.0 - Math.cos(b.yaw) * 1.6; st.player.position.z = b.z - Math.cos(b.yaw) * 1.0 + Math.sin(b.yaw) * 1.6;
    await new Promise((res) => setTimeout(res, 2000));
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const ex = b.x + fx * 5.5 + fz * 2.5, ez = b.z + fz * 5.5 - fx * 2.5;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.2, ez], [b.x + fz * 0.7, tf.heightAt(b.x, b.z) + 0.8, b.z - fx * 0.7]);
    await new Promise((res) => setTimeout(res, 1500));
    return { i, bench: b.id, clip: tv.poses[i]!.clip, at: tv.poses[i]!.at, sign: document.getElementById('tf-rs-sign')?.textContent ?? '' };
  });
  await page.screenshot({ path: 'docs/shots/world-w108-v1-wayside-956x440.png' });
  console.log('W108', JSON.stringify({ atSpring, r }));
  expect(r.i).toBeGreaterThanOrEqual(0);
  expect(r.clip).toBe('sit');
  expect(r.at).toBe(r.bench);
  // off switch
  await page.goto(APP + '?world=1&jac=0&wayside=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tfRoadside?: RS }).__tfRoadside && !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as { __tfRoadside: RS }).__tfRoadside.sights)).toBe(0);
  await browser.close();
});
