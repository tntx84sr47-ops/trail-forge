/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T-33 T33c in the real game (world v2): the decorative forest follows the regions. The forest region (high
 * ground the old 5.5–22 m band left bare) has dense pines; the meadow has a few broadleaf trees in open grass.
 * The forest stays 7 draw batches however many trees (total draw calls logged). 956x440 emulated touch (SwiftShader, not an iPhone).
 * Shots: docs/shots/world-t33c-forest-956x440.png, docs/shots/world-t33c-meadow-956x440.png.
 */
test('region trees: forest dense pines, meadow open broadleaf', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfRegionForest?.placed ?? 0), { timeout: 60_000 }).toBeGreaterThan(20);
  const stats = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfRegionForest)));
  console.log('T33c forest', JSON.stringify(stats));
  expect(stats.byRegion.forest ?? 0).toBeGreaterThan(stats.byRegion.meadow ?? 0);
  const view = async (x: number, z: number, yaw: number, shot: string, pitch = -0.05) => {
    await page.evaluate(([x, z, yaw, pitch]) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
      const p = tf.state.player.position;
      tf.state.player.mounted = false;
      for (const h of tf.state.horses) h.mounted = false;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 1;
      tf.state.player.yaw = yaw;
      tf.command({ type: 'look', yaw, pitch });
      const adam = tf.state.companion;
      if (adam) { adam.x = x + 60; adam.z = z + 60; }
      for (let k = 0; k < 6; k++) tf.tick(0.1);
    }, [x, z, yaw, pitch] as const);
    for (let k = 0; k < 5; k++) {
      const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
      if (await skip.count()) await skip.first().click().catch(() => {});
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => (window as any).__tf.sceneInfo());
    console.log('T33c view', shot, JSON.stringify(info));
    // the forest is always the same 7 batches (5 templates + impostors + invisible colliders), however many trees;
    // total draw calls depend on who else is in view (village folk, travellers) and are logged for the W10 budget work
    expect(info.treeBatches).toBeLessThanOrEqual(7);
    await page.screenshot({ path: `docs/shots/world-t33c-${shot}-956x440.png` });
  };
  // the forest region west of camp, looking further west into it; then the meadow north-west, looking across it
  await view(-270, -215, -Math.PI / 2 - 0.5, 'forest');
  await view(-150, 110, Math.atan2(-95, 80), 'meadow', -0.3);
  await browser.close();
});
