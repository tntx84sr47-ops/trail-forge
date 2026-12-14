/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T-33 T33e in the real game (world v2): the map screen counts the region finds. Before any find each region with
 * finds reads "Finds 0 / N"; after claiming two (stand at the stake, the find command) the map (tap on the minimap)
 * marks both with an orange diamond and the counts read 2 / 36 in total (canvas data-finds). 956x440 emulated touch.
 * Shot: docs/shots/world-t33e-map-finds-956x440.png.
 */
test('map screen: claimed finds and n / N per region', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfFinds?.shown ?? 0), { timeout: 60_000 }).toBeGreaterThan(30);
  await page.waitForTimeout(3000);
  for (let k = 0; k < 8; k++) {
    const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
    if (await skip.count()) await skip.first().click().catch(() => {});
    await page.waitForTimeout(400);
  }
  const claimed = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    const spots = (window as any).__tfFinds.spots as { id: string; x: number; z: number }[];
    const ids = ['camp_fern_circle', 'quiet_pebbles'];
    const got: string[] = [];
    for (const id of ids) {
      const s = spots.find((q) => q.id === id)!;
      const p = tf.state.player.position;
      p.x = s.x + 1;
      p.z = s.z + 1;
      p.y = tf.heightAt(p.x, p.z) + 0.5;
      tf.tick(0.1);
      tf.command({ type: 'regionFind' });
      tf.tick(0.1);
      if (tf.state.discovered.includes('find:' + id)) got.push(id);
    }
    // back near camp, so the minimap is the usual one
    const p = tf.state.player.position;
    p.x = tf.state.camp.x + 4;
    p.z = tf.state.camp.z + 4;
    p.y = tf.heightAt(p.x, p.z) + 0.5;
    tf.tick(0.1);
    return got;
  });
  expect(claimed).toEqual(['camp_fern_circle', 'quiet_pebbles']);
  await page.waitForTimeout(500);
  // a real touch at the minimap's centre (as in world2-w3-map); a toast can still be fading over it, so tap again if needed
  const mm = (await page.locator('#minimapWrap').boundingBox())!;
  for (let k = 0; k < 8 && !(await page.locator('#mapV2').isVisible()); k++) {
    // a story cutscene (the camp lantern) can start after the walk back and hides the HUD: skip it first
    const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
    if (await skip.first().isVisible().catch(() => false)) {
      await skip.first().click().catch(() => {});
      await page.waitForTimeout(600);
      continue;
    }
    await page.touchscreen.tap(mm.x + mm.width / 2, mm.y + mm.height / 2);
    await page.waitForTimeout(700);
  }
  await expect(page.locator('#mapV2')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (document.getElementById('mapV2Canvas') as HTMLCanvasElement).dataset.finds)).toBe('2/36');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/world-t33e-map-finds-956x440.png' });
  await browser.close();
});
