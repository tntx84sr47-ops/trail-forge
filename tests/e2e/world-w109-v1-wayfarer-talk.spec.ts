import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W109 V1-WAYFARER-TALK in the real client: on the family's v1 world, next to a W107 wayfarer the «💬 Talk to the
 * traveller» chip shows; a tap shows their line — where they are going and how far, where from, and the W108 wayside
 * spring / bench they rested at. 956x440 touch, SwiftShader (not an iPhone). Shot: docs/shots/world-w109-v1-wayfarer-talk-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TV = { plans: number; poses: { id: string; x: number; z: number; yaw: number; clip: string; at: string | null }[]; when(i: number, clip: string, at?: string): number | null };

test('v1 family world: talk to a wayfarer on the footpath', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0&lang=en', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && ((window as unknown as { __tfTravel?: TV }).__tfTravel?.plans ?? 0) >= 3, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  // a wayfarer walking on, a little after a wayside stop; the hero beside them (held there), the clock nearly still
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const tv = (window as unknown as { __tfTravel: TV }).__tfTravel;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    let i = -1, t = 0;
    for (let k = 0; k < tv.plans; k++) { const w = tv.when(k, 'sit', 'rs1:') ?? tv.when(k, 'idle', 'rs1:'); if (w !== null) { i = k; t = w + 25; break; } }
    let hold = t;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; st.simTime = hold; hold += 0.005; }, 100);
    await new Promise((res) => setTimeout(res, 600));
    for (let k = 0; k < 40 && document.getElementById('tf-tv-talk')?.hidden !== false; k++) {
      const q = tv.poses[i]!;
      st.player.mounted = false;
      st.player.position.x = q.x + Math.cos(q.yaw) * 2; st.player.position.z = q.z - Math.sin(q.yaw) * 2;
      await new Promise((res) => setTimeout(res, 300));
    }
    return { i, chip: document.getElementById('tf-tv-talk')?.textContent ?? '', shown: document.getElementById('tf-tv-talk')?.hidden === false };
  });
  expect(r.shown).toBe(true);
  expect(r.chip).toMatch(/Talk|Поговорить/);
  await page.locator('#tf-tv-talk').tap();
  await expect.poll(() => page.evaluate(() => document.getElementById('tf-tv-say')?.hidden === false)).toBe(true);
  const said = await page.evaluate(async (i: number) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const tv = (window as unknown as { __tfTravel: TV }).__tfTravel;
    const q = tv.poses[i]!, p = tf.state.player.position;
    // camera from the side of the pair, so both the hero and the wayfarer show
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    const ex = mx + (dz / d) * 4.6, ez = mz - (dx / d) * 4.6;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.9, ez], [mx, tf.heightAt(mx, mz) + 0.9, mz]);
    await new Promise((res) => setTimeout(res, 1200));
    return document.getElementById('tf-tv-say')?.textContent ?? '';
  }, r.i);
  await page.screenshot({ path: 'docs/shots/world-w109-v1-wayfarer-talk-956x440.png' });
  console.log('W109', JSON.stringify({ r, said }));
  expect(said).toMatch(/m to go|м\.|м,|I am home|Resting|settled|camp|лагер/);
  expect(said).toMatch(/spring|bench|Родник|Скамейка|drink|Sit down|Присядь|попей/);
  await browser.close();
});
