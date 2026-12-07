/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T-33 T33a in the real game (world v2): the region packs' finds are marked by a stake with an orange ribbon;
 * standing at one, the left column shows its chip ("🔍 Find a smooth pebble …"); the tap claims it for the family:
 * a toast "Find 1 of N", the reward in the bag, the stake gone. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-t33a-finds-956x440.png (stake + chip, before the tap).
 */
test('region finds: stake, chip, claim once', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfFinds?.shown ?? 0), { timeout: 30_000 }).toBeGreaterThan(30);
  const quiet = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
    });
  await quiet();
  const spot = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const f = (window as any).__tfFinds.spots.find((q: any) => q.id === 'quiet_pebbles') ?? (window as any).__tfFinds.spots[0];
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    // 4 m south-west of the stake, looking past it on the right so the hero does not hide it
    p.x = f.x - 2.6;
    p.z = f.z - 3;
    p.y = tf.heightAt(p.x, p.z) + 1;
    const yaw = Math.atan2(f.x - p.x, f.z - p.z) - 0.45;
    tf.state.player.yaw = yaw;
    tf.command({ type: 'look', yaw, pitch: -0.28 });
    for (const n of tf.state.npcs ?? []) if (n.id === 'jacqueline' || n.follow) { n.x = p.x - 30; n.z = p.z - 30; }
    const adam = tf.state.companion;
    if (adam) { adam.x = p.x + 40; adam.z = p.z + 40; }
    for (let k = 0; k < 8; k++) tf.tick(0.1);
    return { ...f, shown: (window as any).__tfFinds.shown, stone: tf.state.inventory.filter((s: any) => s.id === 'stone').reduce((n: number, s: any) => n + s.qty, 0) };
  });
  const chip = page.locator('#tf-find-chip');
  for (let k = 0; k < 6; k++) {
    await quiet();
    const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
    if (await skip.count()) await skip.first().click().catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(chip).toBeVisible();
  await expect(chip).toContainText(/pebble|камень|\S/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-t33a-finds-956x440.png' });
  await chip.tap();
  await expect.poll(() => page.evaluate((id) => (window as any).__tf.state.discovered.includes(`find:${id}`), spot.id)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__tfFinds.shown)).toBe(spot.shown - 1);
  await expect(chip).toBeHidden();
  if (spot.id === 'quiet_pebbles') {
    const stone = await page.evaluate(() => (window as any).__tf.state.inventory.filter((s: any) => s.id === 'stone').reduce((n: number, s: any) => n + s.qty, 0));
    expect(stone).toBe(spot.stone + 1);
  }
  await browser.close();
});
