/**
 * Photo mode, one fly-by, and the camp frame still under 146 draws. 956×440.
 */
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

async function boot(query: string) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void; state: { quests?: { scenes?: unknown[] }; story?: { card?: unknown } } } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.addStyleTag({ content: '#q1-scene,#tutorial,#storyCard{display:none!important}' });
  return { browser, page };
}

test('photo mode hides the HUD, orbits, and saves a jpeg', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await boot('?gpu=1&photo=1&cam=1');
  await page.locator('#tf-photo-open').tap({ force: true });
  await expect(page.locator('#tf-photo-bar')).toBeVisible();
  const hidden = await page.evaluate(() => getComputedStyle(document.getElementById('hud')!).visibility);
  expect(hidden).toBe('hidden');
  await page.screenshot({ path: 'docs/shots/photo-before-956x440.png' });
  const stage = page.locator('#tf-photo-stage');
  const box = await stage.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(box!.x + 200, box!.y + 180);
  await page.mouse.down();
  await page.mouse.move(box!.x + 320, box!.y + 140);
  await page.mouse.up();
  await page.locator('#tf-photo-snap').tap({ force: true });
  await page.waitForFunction(() => ((window as unknown as { __tfPhoto?: { bytes: number } }).__tfPhoto?.bytes ?? 0) > 800, null, { timeout: 8_000 });
  await page.screenshot({ path: 'docs/shots/photo-after-956x440.png' });
  await browser.close();
});

test('the first mount plays one fly-by and a tap skips it', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&cine=1&cam=1');
  await page.evaluate(() => {
    localStorage.setItem('tf.cine.camp', '1');
    localStorage.setItem('tf.cine.sunset', '1');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number } }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  const skip = page.locator('#tf-cine-skip');
  await expect(skip).toBeVisible({ timeout: 8_000 });
  await page.screenshot({ path: 'docs/shots/cine-mount-956x440.png' });
  await page.evaluate(() => document.getElementById('tf-cine-skip')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
  await expect(skip).toBeHidden();
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf;
    tf.command({ type: 'dismount' });
    tf.command({ type: 'mount' });
  });
  await page.waitForTimeout(400);
  await expect(skip).toBeHidden();
  await browser.close();
});

test('idle frames stay within 146 draws', async () => {
  test.setTimeout(180_000);
  const off = await boot('?gpu=1&photo=0&cine=0&sway=0');
  await off.page.waitForTimeout(600);
  const before = await off.page.evaluate(() => (window as unknown as { __tf: { sceneInfo: () => { drawCalls: number; triangles: number; treeBatches: number } } }).__tf.sceneInfo());
  await off.page.screenshot({ path: 'docs/shots/photo-draws-before-956x440.png' });
  await off.browser.close();
  const on = await boot('?gpu=1&photo=1&cine=0&sway=1');
  await on.page.waitForTimeout(600);
  const after = await on.page.evaluate(() => (window as unknown as { __tf: { sceneInfo: () => { drawCalls: number; triangles: number; treeBatches: number } } }).__tf.sceneInfo());
  await on.page.screenshot({ path: 'docs/shots/photo-draws-after-956x440.png' });
  console.log(JSON.stringify({ before, after }));
  expect(before.drawCalls).toBeLessThanOrEqual(146);
  expect(after.drawCalls).toBeLessThanOrEqual(146);
  expect(Math.abs(after.drawCalls - before.drawCalls)).toBeLessThanOrEqual(2);
  expect(after.treeBatches).toBe(before.treeBatches);
  await on.browser.close();
});
