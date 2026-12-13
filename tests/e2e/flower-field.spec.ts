import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FLOWERS on the iPhone path (iPhone UA + ?gpu=1, quality high, world v2).
 * The camp flower batch swaps orange spheres for 6-tri blossoms. ?flowers=0 keeps the spheres.
 * SwiftShader draws the picture; the triangle counts are exact, the frame rate is not a phone claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

type Probe = {
  on: boolean;
  placed: number;
  drawn: number;
  tris: number;
  triangles: number;
  legacyCount: number;
  legacyTris: number;
  legacyTriangles: number;
  saved: number;
  species: Record<string, number>;
  habitats: Record<string, number>;
  focus: { x: number; z: number; y: number; n: number } | null;
};
type TF = {
  state: { player: { position: { x: number; y: number; z: number } }; timeOfDay: number; weather: string; quality: string };
  sceneInfo(): { drawCalls: number; triangles: number };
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
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.goCamp();
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
  });
  await page.waitForTimeout(1200);
  return { browser, page };
}

async function clean(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    document.getElementById('pwaHint')?.remove();
    document.querySelectorAll('.pwa-hint,.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
  });
}

async function probe(page: import('@playwright/test').Page): Promise<Probe | null> {
  return page.evaluate(() => (window as unknown as { __tfFlowers?: () => Probe }).__tfFlowers?.() ?? null);
}

/** Stand just off `x,z` (under the 18 m rebuild) and look down at the patch. */
async function lookAt(page: import('@playwright/test').Page, x: number, z: number) {
  await page.evaluate(
    ({ x, z }) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const y = tf.heightAt(x, z);
      tf.state.player.position.x = x + 6.5;
      tf.state.player.position.z = z - 1.5;
      tf.state.player.position.y = tf.heightAt(x + 6.5, z - 1.5);
      document.getElementById('pwaHint')?.remove();
      document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,.pwa-hint').forEach((e) => e.remove());
      tf.camAt([x + 2.4, y + 2.05, z + 3.4], [x - 0.3, y + 0.45, z - 0.8]);
    },
    { x, z },
  );
}

test('wildflowers replace the camp spheres on the phone path', async () => {
  test.setTimeout(420_000);
  // Same camp viewpoint on both pages so draw calls and triangles compare.
  const campEye = { x: 2, z: 16 };
  const off = await boot('?gpu=1&world=2&flowers=0');
  await lookAt(off.page, campEye.x, campEye.z);
  await off.page.waitForTimeout(1200);
  const before = await probe(off.page);
  const beforeInfo = await off.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo());
  await clean(off.page);
  await off.page.screenshot({ path: 'docs/shots/flowers-camp-before-956x440.png' });
  await off.browser.close();

  const on = await boot('?gpu=1&world=2');
  await on.page.waitForFunction(() => {
    const p = (window as unknown as { __tfFlowers?: () => Probe }).__tfFlowers?.();
    return !!p?.on && p.placed > 20 && p.tris === 6;
  }, null, { timeout: 30_000 });
  const camp = await probe(on.page);
  expect(camp?.on).toBe(true);
  expect(camp?.tris).toBe(6);
  expect(camp?.legacyTris).toBe(30);
  expect(camp?.saved).toBeGreaterThan(0);
  expect(Object.keys(camp?.species ?? {}).length).toBeGreaterThanOrEqual(2);
  await lookAt(on.page, campEye.x, campEye.z);
  await on.page.waitForTimeout(1200);
  const campInfo = await on.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo());
  await clean(on.page);
  await on.page.screenshot({ path: 'docs/shots/flowers-camp-after-956x440.png' });

  await lookAt(on.page, -180, 300);
  await on.page.waitForFunction(() => {
    const p = (window as unknown as { __tfFlowers?: () => Probe }).__tfFlowers?.();
    return !!p && p.placed > 10 && Math.hypot((p.focus?.x ?? 0) + 180, (p.focus?.z ?? 0) - 300) < 80;
  }, null, { timeout: 20_000 });
  const meadow = await probe(on.page);
  const meadowFocus = meadow?.focus ?? { x: -180, z: 300, y: 0, n: 1 };
  await lookAt(on.page, meadowFocus.x, meadowFocus.z);
  await on.page.waitForTimeout(800);
  const meadowInfo = await on.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo());
  await clean(on.page);
  await on.page.screenshot({ path: 'docs/shots/flowers-meadow-956x440.png' });

  await lookAt(on.page, 14, -80);
  await on.page.waitForTimeout(900);
  await clean(on.page);
  await on.page.screenshot({ path: 'docs/shots/flowers-bank-956x440.png' });

  await lookAt(on.page, -200, 20);
  await on.page.waitForTimeout(900);
  await clean(on.page);
  await on.page.screenshot({ path: 'docs/shots/flowers-edge-956x440.png' });

  await on.page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'setQuality', q: 'low' }));
  await on.page.waitForTimeout(600);
  const low = await probe(on.page);
  expect(low?.on).toBe(false);

  console.log('[flowers]', JSON.stringify({ before, camp, meadow: { placed: meadow?.placed, species: meadow?.species, habitats: meadow?.habitats, saved: meadow?.saved }, beforeInfo, campInfo, meadowInfo }));
  expect(before?.on).toBe(false);
  // The sphere batch and the blossom batch are the same InstancedMesh (one draw). Frame totals still
  // move with the shadow governor, so the hard gate is the batch itself: fewer triangles, savings > 0.
  expect(camp?.saved).toBeGreaterThan(8_000);
  expect(camp?.triangles).toBeLessThan(camp?.legacyTriangles ?? 0);
  expect(campInfo.triangles).toBeLessThan(beforeInfo.triangles + 5_000);
  await on.browser.close();
});
