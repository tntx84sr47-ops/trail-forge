/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H1c in the real game: at the Meadow stable's gate a "Stable" chip appears; tapping it opens the stable
 * sheet (one row per stall); "Lead in" puts your horse in a stall (it then shows with its name and care bars) and
 * "Take out" brings it back. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h1c-stable-panel-956x440.png.
 */
test('stable panel: chip at the gate, lead in, take out', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    tf.state.timeOfDay = 0.45;
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife?.stables?.find((q: any) => q.villageId === 'meadow');
    if (!s) return null;
    const p = tf.state.player.position;
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    const h = tf.state.horses.find((x: any) => x.tamed);
    h.mounted = false;
    h.x = gate.x + 2; h.z = gate.z + 1;
    tf.state.coins = Math.max(tf.state.coins, 20);
    const y = Math.atan2(s.x - p.x, s.z - p.z);
    tf.command({ type: 'look', yaw: y, pitch: -0.3 });
    return { s, horse: h.id };
  });
  expect(r, 'a Meadow stable exists').toBeTruthy();
  // closed sheet is really gone (was drawn empty over the game: .tf-site display:flex beat [hidden])
  await expect(page.locator('#tf-stable')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('tf-stable')!).display)).toBe('none');
  const chip = page.locator('#tf-stable-chip');
  await expect(chip).toBeVisible({ timeout: 10_000 });
  await chip.tap();
  const sheet = page.locator('#tf-stable');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-stall]')).toHaveCount(r!.s.cap);
  await expect(sheet.locator(`[data-cand="${r!.horse}"]`)).toBeVisible();
  await sheet.locator('[data-st="in"]').tap();
  await expect(sheet.locator(`[data-horse="${r!.horse}"]`)).toBeVisible({ timeout: 5000 });
  const stable = await page.evaluate((id: string) => (window as any).__tf.state.horseLife.ids[id].stable, r!.horse);
  expect(stable).toBe(r!.s.id);
  await expect(sheet.locator(`[data-horse="${r!.horse}"] .tf-stable-bar`)).toHaveCount(6); // 4 care bars + H6a health, hooves
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/world-wq3-h1c-stable-panel-956x440.png' });
  await sheet.locator(`[data-st="out"][data-id="${r!.horse}"]`).tap();
  await expect(sheet.locator(`[data-horse="${r!.horse}"]`)).toHaveCount(0, { timeout: 5000 });
  const after = await page.evaluate((id: string) => (window as any).__tf.state.horseLife.ids[id].stable, r!.horse);
  expect(after).toBeNull();
  await browser.close();
});
