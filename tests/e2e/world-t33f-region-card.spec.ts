/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T-33 T33f in the real game (world v2): walking into a region the family has never been to shows its card (map
 * name + the pack's identity line + finds count) and the world remembers it (discovered region:<id>); leaving and
 * coming back shows only the small name chip. 956x440 emulated touch. Shot: docs/shots/world-t33f-region-card-956x440.png.
 */
test('region card: first arrival card, then a name chip', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => !!(window as any).__tfRegionCard), { timeout: 60_000 }).toBe(true);
  await page.waitForTimeout(3000);
  for (let k = 0; k < 8; k++) {
    const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
    if (await skip.count()) await skip.first().click().catch(() => {});
    await page.waitForTimeout(400);
  }
  const go = (x: number, z: number) =>
    page.evaluate(([x, z]) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
      tf.state.player.mounted = false;
      for (const h of tf.state.horses) h.mounted = false;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.5;
      const adam = tf.state.companion;
      if (adam) { adam.x = x + 50; adam.z = z + 50; }
      tf.tick(0.1);
    }, [x, z] as const);
  // into the old pinewood (inside its polygon, away from its finds)
  await go(-300, -300);
  await expect.poll(() => page.evaluate(() => (window as any).__tfRegionCard.shown), { timeout: 15_000 }).toBe('card');
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.discovered.includes('region:forest'))).toBe(true);
  const card = page.locator('#tf-region-card');
  await expect(card).toContainText(/Old pinewood|Старый бор/);
  await expect(card).toContainText(/Ancient timber|Старые деревья/);
  await expect(card).toContainText(/Finds 0 \/ \d+|Находки 0 \/ \d+/);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/world-t33f-region-card-956x440.png' });
  // over to the hay meadow (its own first card), then into the pinewood again: only the name chip, no second card, one mark
  await go(-245, 190);
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.discovered.includes('region:meadow')), { timeout: 15_000 }).toBe(true);
  const cardsBefore = await page.evaluate(() => (window as any).__tfRegionCard.cards);
  await go(-300, -300);
  await expect.poll(() => page.evaluate(() => (window as any).__tfRegionCard.chips), { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => (window as any).__tfRegionCard.cards)).toBe(cardsBefore);
  expect(await page.evaluate(() => (window as any).__tf.state.discovered.filter((d: string) => d === 'region:forest').length)).toBe(1);
  await browser.close();
});
