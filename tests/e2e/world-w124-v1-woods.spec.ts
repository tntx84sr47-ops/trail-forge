import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W124 V1-WOODS in the real client: the family (v1) world's woods are planted by groves in the heart of the
 * MAP-REAL-9 woods field (client/src/render/world2/v1-forest.ts) instead of single trees scattered over the map.
 * `?v1woods=0` = before. 956x440 touch, SwiftShader (software GL: the smallest tree budget, not an iPhone).
 * Shots: docs/shots/world-w124-v1-woods-956x440.png (after), …-before-… (?v1woods=0), the same spot and eye.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Q = { colliders(): number; treesNear(x: number, z: number, r: number): number };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + q + '&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: 'high' });
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: Q }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 60_000 });
}

/** Trees in total, and how many 20 m grid spots within ±500 m have ≥ 20 trees within 30 m (a real wood). */
async function woods(page: Page): Promise<{ total: number; dense: number; best: { x: number; z: number; n: number } }> {
  return page.evaluate(() => {
    const q = (window as unknown as { __tfV1Country: Q }).__tfV1Country;
    const c = (window as unknown as { __tf: TF }).__tf.state.camp;
    let dense = 0, best = { x: 0, z: 0, n: -1 };
    for (let x = -500; x <= 500; x += 20) for (let z = -500; z <= 500; z += 20) {
      const n = q.treesNear(x, z, 30);
      if (n >= 20) dense++;
      // the densest wood away from the camp rings
      if (Math.hypot(x - c.x, z - c.z) > 110 && n > best.n) best = { x, z, n };
    }
    return { total: q.colliders(), dense, best };
  });
}

async function look(page: Page, s: { x: number; z: number }): Promise<void> {
  await page.evaluate(async (s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const ang = Math.atan2(tf.state.camp.x - s.x, tf.state.camp.z - s.z); // from the camp's side
    const ex = s.x + Math.sin(ang) * 38, ez = s.z + Math.cos(ang) * 38;
    const p = tf.state.player.position;
    p.x = ex + Math.sin(ang) * 6; p.z = ez + Math.cos(ang) * 6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [s.x, tf.heightAt(s.x, s.z) + 4, s.z]);
    await new Promise((r) => setTimeout(r, 3500));
  }, s);
}

test('W124: real woods on the family (v1) world', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '?world=1&bgfast=1&v1woods=0');
  const before = await woods(page);
  await open(page, '?world=1&bgfast=1');
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.worldV ?? 1)).toBe(1);
  const after = await woods(page);
  const stats = await page.evaluate(() => (window as unknown as { __tfV1Woods: unknown }).__tfV1Woods);
  console.log('W124 v1 woods', JSON.stringify({ before, after, stats }));
  // W131: the clearings round the woods' giants take a few plants out on purpose; 420 were planted
  const cleared = await page.evaluate(() => ((window as unknown as { __tfV1Woodland?: { hearts(): { cleared: number }[] } }).__tfV1Woodland?.hearts() ?? []).reduce((a, h) => a + h.cleared, 0));
  expect(after.total + cleared).toBeGreaterThanOrEqual(420);
  expect(after.total).toBeGreaterThan(before.total);
  expect(after.dense).toBeGreaterThan(2 * Math.max(1, before.dense));
  await look(page, after.best);
  await page.screenshot({ path: 'docs/shots/world-w124-v1-woods-956x440.png' });
  await open(page, '?world=1&bgfast=1&v1woods=0');
  await look(page, after.best);
  await page.screenshot({ path: 'docs/shots/world-w124-v1-woods-before-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
