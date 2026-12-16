import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W123 in the real client: on the family (v1) world the forest floor (GFX-WOODFLOOR) and the wild signs
 * (GFX-WILDSIGNS), brought to v1 by WORLD W122, keep off the LIVEOPS sites and ponds (v1-keepout.ts) — the same circles
 * the v1 windfall keeps off — placed from the forest's own tree colliders. 956x440 touch, SwiftShader.
 * Shot: docs/shots/world-w123-v1-keepout-956x440.png (a site near camp: the molehill runs stop at its edge).
 */
type TF = { state: any; command(c: unknown): void; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Site = { x: number; z: number; r: number };

test('W123: the v1 floor and wild signs keep off the LIVEOPS sites and ponds', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(APP + '?world=1&bgfast=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: 'high' });
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: { colliders(): number } }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 60_000 });
  await page.waitForFunction(() => ((window as unknown as { __tfWoodFloor?: { items: number } }).__tfWoodFloor?.items ?? 0) > 0, null, { timeout: 30_000 });
  const r = await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const q = (window as unknown as { __tfV1Country: { colliders(): number; keepout(st: unknown): Site[] } }).__tfV1Country;
    const sites = q.keepout(st);
    const ws = (window as unknown as { __tfWildSigns: { near(x: number, z: number, r: number): { kind: string; x: number; z: number }[] } }).__tfWildSigns;
    const mounds = ws.near(st.camp.x, st.camp.z, 450);
    const inside = mounds.filter((m) => sites.some((s) => Math.hypot(m.x - s.x, m.z - s.z) < s.r)).length;
    const items = (window as unknown as { __tfWoodFloor: { items: number } }).__tfWoodFloor.items;
    return { colliders: q.colliders(), sites: sites.length, mounds: mounds.length, inside, items };
  });
  console.log('W123 v1 keepout', JSON.stringify(r));
  expect(r.sites).toBeGreaterThan(0);
  expect(r.mounds).toBeGreaterThan(0);
  expect(r.inside).toBe(0);
  expect(r.items).toBeGreaterThan(0);
  // the site near camp with the most molehills just outside it: the runs stop at its edge
  await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF & { heightAt(x: number, z: number): number } }).__tf;
    const st = tf.state;
    const sites = (window as unknown as { __tfV1Country: { keepout(st: unknown): Site[] } }).__tfV1Country.keepout(st);
    const ws = (window as unknown as { __tfWildSigns: { near(x: number, z: number, r: number): { x: number; z: number }[] } }).__tfWildSigns;
    const ring = (q: Site) => ws.near(q.x, q.z, q.r + 8).length;
    const s = sites.filter((q) => Math.hypot(q.x - st.camp.x, q.z - st.camp.z) < 220).sort((a, b) => ring(b) - ring(a))[0]!;
    const d = s.r + 9, ex = s.x - d * 0.7, ez = s.z - d * 0.7;
    const p = st.player.position;
    p.x = ex - 20; p.z = ez - 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex, tf.heightAt(ex, ez) + 3.2, ez], [s.x, tf.heightAt(s.x, s.z), s.z]);
    await new Promise((r) => setTimeout(r, 3500));
  });
  await page.screenshot({ path: 'docs/shots/world-w123-v1-keepout-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
