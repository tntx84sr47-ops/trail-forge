/**
 * Controls card after the tutorial, the prompt pill as Action, the toddler Dismount beat,
 * and a mount with the camera glide on versus off. 956×440.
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
  return { browser, page };
}

test('controls card opens once after the tutorial', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await boot('?gpu=1&coach=1');
  await page.locator('#tutSkip').tap({ force: true });
  const sheet = page.locator('#tf-controls-help');
  await expect(sheet).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/controls-after-tutorial-956x440.png' });
  await page.locator('#tf-controls-ok').tap({ force: true });
  await expect(sheet).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event('tf:tutorial-done')));
  await expect(sheet).toBeHidden();
  await browser.close();
});

test('world prompt pill taps as Action', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&promptact=1');
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { goNear: (k?: string) => string; command: (c: unknown) => void; state: { hotbar: (string | null)[]; hotbarIndex: number } } }).__tf;
    tf.state.hotbar[0] = 'axe';
    tf.state.hotbarIndex = 0;
    tf.command({ type: 'hotbar', slot: 0 });
    tf.goNear('tree');
  });
  const prompt = page.locator('#worldPrompt');
  await expect(prompt).toBeVisible({ timeout: 10_000 });
  await expect(prompt).toContainText(/Hold Action|Держи/);
  const role = await prompt.getAttribute('role');
  expect(role).toBe('button');
  await page.screenshot({ path: 'docs/shots/world-prompt-action-956x440.png' });
  await prompt.tap({ force: true });
  await page.waitForFunction(() => !!(window as unknown as { __tf: { state: { player: { work?: unknown } } } }).__tf.state.player.work, null, { timeout: 8_000 });
  await browser.close();
});

test('toddler beat waits for Dismount', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&todbeat=1');
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number }; mounted: boolean }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  const card = page.locator('#tf-toddler-off');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText(/Dismount|Спешиться/);
  await page.screenshot({ path: 'docs/shots/toddler-dismount-956x440.png' });
  await page.locator('#tf-toddler-off-btn').tap({ force: true });
  await expect(card).toBeHidden();
  await page.waitForFunction(() => !(window as unknown as { __tf: { state: { player: { mounted: boolean } } } }).__tf.state.player.mounted);
  await browser.close();
});

test('mount camera: glide versus the old pop', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots', { recursive: true });
  for (const [q, name] of [['?gpu=1&ridefeel=0', 'before'], ['?gpu=1&ridefeel=1', 'after']] as const) {
    const { browser, page } = await boot(q);
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number } }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
      const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
      h.tamed = true;
      h.summoned = true;
      const p = tf.state.player.position;
      h.x = p.x + 2;
      h.z = p.z + 1;
      h.y = tf.game.heightAt(h.x, h.z);
      tf.command({ type: 'mount' });
      tf.command({ type: 'rideGear', gear: name === 'after' ? 'gallop' : 'walk' });
    });
    await page.screenshot({ path: `docs/shots/ride-camera-${name}-956x440.png` });
    await browser.close();
  }
});
