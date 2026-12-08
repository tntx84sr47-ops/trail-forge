/* S-03cb5b1 — another member's boss pile is dimmer with an owner tag (real client, 956x440). Two boss piles lie in front of
   the player: one owned by another member ('dad'), one by the player. Only the foreign one is dimmed and tagged, and it
   stays on the ground (only its owner picks it up). Shot: docs/shots/pile-owner-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test("S-03cb5b1: another member's boss pile is dimmed and tagged", async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.45;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.25 });
    const put = (id: string, own: string, dx: number) => {
      const x = p.x + dx, z = p.z + 3.2, y = tf.heightAt(x, z);
      (st.drops ??= []).push({ id, item: 'iron_ore', qty: 3, x, y, z, fx: x, fy: y, fz: z, t: 5, own });
    };
    put('qa_foreign', 'dad', -0.9);
    put('qa_mine', st.activeId, 0.9);
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.piles.foreign), { timeout: 10_000 }).toBe(1);
  expect(await page.evaluate(() => (window as any).__tfB1.piles.tags)).toBe(1);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/pile-owner-956x440.png' });
  expect(await page.evaluate(() => (window as any).__tf.state.drops.some((d: any) => d.id === 'qa_foreign'))).toBe(true);
  await browser.close();
});
