import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W121 V2-MEADOW-MACRO in the real client: the v2 meadow takes light and shade from the lie of the land
 * (hollows lusher and darker, crests and sun-facing slopes drier) on the region grass tint, field-sized patches, and
 * fades into the air's blue-grey toward the GFX-HORIZON hills. `?meadow=0` = before. 956x440 touch, SwiftShader (not an iPhone).
 * Shots: docs/shots/world-w121-meadow-{eye,hill}-956x440.png (after), …-before-… (?meadow=0).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + q + '&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

async function shots(page: Page, tag: string): Promise<void> {
  const views: [string, number, number, number, number, number][] = [['eye', 0, 0, 1.7, 0, 1], ['hill', -60, 90, 30, 1, -1]];
  for (const [name, dx, dz, h, ax, az] of views) {
    await page.evaluate(async ([dx, dz, h, ax, az]) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const c = tf.state.player.position;
      const ex = c.x + dx + 8, ez = c.z + dz + 8;
      tf.camAt([ex, tf.heightAt(ex, ez) + h, ez], [ex + ax * 60, tf.heightAt(ex + ax * 60, ez + az * 60) + 1.5, ez + az * 60]);
      await new Promise((r) => setTimeout(r, 2500));
    }, [dx, dz, h, ax, az] as const);
    await page.screenshot({ path: `docs/shots/world-w121-meadow-${name}${tag}-956x440.png` });
  }
}

test('W121: the v2 meadow is painted by the lie of the land and fades into the air', async () => {
  test.setTimeout(280_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '?world=2&bgfast=1&meadow=0');
  expect(await page.evaluate(() => (window as unknown as { __tfMeadow?: unknown }).__tfMeadow ?? null)).toBeNull();
  const lod0 = await page.evaluate(() => (window as unknown as { __tfTerrain: { loadMs: number } }).__tfTerrain.loadMs);
  console.log('W121 terrain loadMs before', lod0);
  await shots(page, '-before');
  await open(page, '?world=2&bgfast=1');
  const m = await page.evaluate(() => (window as unknown as { __tfMeadow: { on: boolean; redMin: number; redMax: number; verts: number } }).__tfMeadow);
  console.log('W121', JSON.stringify(m));
  expect(m.on).toBe(true);
  expect((m as unknown as { v2: boolean }).v2).toBe(true);
  const lod = await page.evaluate(() => (window as unknown as { __tfTerrain: { loadMs: number } }).__tfTerrain.loadMs);
  console.log('W121 terrain loadMs', lod);
  expect(m.redMin).toBeLessThan(0.85); // lush hollows
  expect(m.redMax).toBeGreaterThan(1.2); // dry crests / straw patches
  await shots(page, '');
  expect(errors).toEqual([]);
  await browser.close();
});
