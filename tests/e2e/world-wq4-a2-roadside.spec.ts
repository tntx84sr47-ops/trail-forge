/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ4 A2 in the real game (world v2): roadside sights are drawn along the roads (waymarker post, a spring basin or
 * a bench); standing at a spring the left column shows the waymarker ("🪧 <village> N m · …") and "💧 Drink"; the tap
 * gives water back. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq4-a2-roadside-956x440.png.
 */
test('roadside: waymarker + spring on a v2 road, drink', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfRoadside?.sights ?? 0), { timeout: 30_000 }).toBeGreaterThan(10);
  // S-55978ea: every sight of the world is one baked mesh + one water mesh — 2 draw calls wherever you stand
  expect(await page.evaluate(() => (window as any).__tfRoadside.calls)).toBe(2);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    const s = (window as any).__tfRoadside.spots.find((q: any) => q.kind === 'spring');
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    // 2.5 m in front of the post, looking at it (the post faces the road)
    p.x = s.x + Math.sin(s.yaw) * 2.5;
    p.z = s.z + Math.cos(s.yaw) * 2.5;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = s.yaw + Math.PI;
    const adam = tf.state.companion;
    if (adam) { adam.x = p.x + 40; adam.z = p.z + 40; }
    tf.state.vitals.thirst = 20;
    for (let k = 0; k < 8; k++) tf.tick(0.1);
  });
  const sign = page.locator('#tf-rs-sign');
  const act = page.locator('#tf-rs-act');
  await expect(sign).toBeVisible();
  await expect(sign).toContainText(/\d+ (m|м)/);
  await expect(act).toContainText(/Drink|Попить/);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-wq4-a2-roadside-956x440.png' });
  await act.tap();
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.vitals.thirst)).toBeGreaterThan(60);
  await browser.close();
});
