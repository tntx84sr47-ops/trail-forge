import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-COVER on the iPhone path: shrubs and ferns swap to 12-tri meshes, grass thins off the meadow.
 * ?plants=0 and ?grassdensity=0 keep the batches the game built. SwiftShader counts triangles; it is not a phone FPS.
 */
const VP = { width: 956, height: 440 };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

type Part = { on: boolean; count: number; tris: number; triangles: number; legacyCount: number; legacyTris: number; legacyTriangles: number; saved: number };
type Probe = { plantsOn: boolean; grassOn: boolean; shrub: Part; fern: Part; grass: Part };
type TF = {
  state: { player: { position: { x: number; y: number; z: number } }; timeOfDay: number; weather: string };
  sceneInfo(): { drawCalls: number; triangles: number; shadows: boolean };
  command(c: unknown): void;
  camAt(eye: number[] | null, at?: number[]): void;
  goCamp(): void;
  heightAt(x: number, z: number): number;
};

async function boot(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,.pwa-hint').forEach((e) => e.remove());
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.goCamp();
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
  });
  await page.waitForTimeout(900);
  return { browser, page };
}

async function clean(page: import('@playwright/test').Page) {
  await page.evaluate(() => document.querySelectorAll('#pwaHint,.pwa-hint,.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove()));
}

async function look(page: import('@playwright/test').Page, x: number, z: number) {
  await page.evaluate(
    ({ x, z }) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const y = tf.heightAt(x, z);
      tf.state.player.position.x = x + 9;
      tf.state.player.position.z = z + 9;
      tf.state.player.position.y = tf.heightAt(x + 9, z + 9);
      tf.camAt([x + 7, y + 3.4, z + 9], [x, y + 0.35, z]);
    },
    { x, z },
  );
}

test('shrubs, ferns and meadow grass on the phone path', async () => {
  test.setTimeout(300_000);
  const spot = { x: 18, z: 22 };
  const off = await boot('?gpu=1&world=2&plants=0&grassdensity=0');
  await look(off.page, spot.x, spot.z);
  await off.page.waitForTimeout(800);
  await clean(off.page);
  const before = await off.page.evaluate(() => (window as unknown as { __tfCover?: () => Probe }).__tfCover?.() ?? null);
  const beforeInfo = await off.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo());
  await off.page.screenshot({ path: 'docs/shots/cover-camp-before-956x440.png' });
  await look(off.page, -160, 220);
  await off.page.waitForTimeout(700);
  await clean(off.page);
  await off.page.screenshot({ path: 'docs/shots/cover-meadow-before-956x440.png' });
  await off.browser.close();

  const on = await boot('?gpu=1&world=2');
  await on.page.waitForFunction(() => {
    const p = (window as unknown as { __tfCover?: () => Probe }).__tfCover?.();
    return !!p?.plantsOn && p.shrub.tris === 12 && p.fern.tris === 12 && p.grassOn && p.grass.saved > 0;
  }, null, { timeout: 30_000 });
  const camp = await on.page.evaluate(() => (window as unknown as { __tfCover: () => Probe }).__tfCover());
  expect(camp.shrub.legacyTris).toBe(88);
  expect(camp.fern.legacyTris).toBe(192);
  expect(camp.shrub.saved).toBeGreaterThan(0);
  expect(camp.fern.saved).toBeGreaterThan(0);
  expect(camp.grass.count).toBeLessThan(camp.grass.legacyCount);
  await look(on.page, spot.x, spot.z);
  await on.page.waitForTimeout(800);
  await clean(on.page);
  const campInfo = await on.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo());
  await on.page.screenshot({ path: 'docs/shots/cover-camp-after-956x440.png' });

  await look(on.page, -160, 220);
  await on.page.waitForTimeout(700);
  await clean(on.page);
  await on.page.screenshot({ path: 'docs/shots/cover-meadow-after-956x440.png' });

  await on.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'setQuality', q: 'low' }));
  await on.page.waitForTimeout(500);
  const low = await on.page.evaluate(() => (window as unknown as { __tfCover: () => Probe }).__tfCover());
  expect(low.plantsOn).toBe(false);
  expect(low.grassOn).toBe(false);

  console.log('[cover]', JSON.stringify({ before, camp, beforeInfo, campInfo }));
  await on.browser.close();
});
