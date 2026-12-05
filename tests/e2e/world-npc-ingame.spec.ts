/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD N1 in the real game: stand 3 m in front of the nearest sim villager in Lakeside (v2 default world), day, clear,
 * and look at them. SHOT env = before / after. 956x440 emulated touch (not an iPhone).
 */
const SHOT = process.env.SHOT ?? 'after';
test('real village: a villager up close', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
  });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const n = tf.state.npcs.filter((x: any) => !x.hostile).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!n) return null;
    // freeze the villager in place, facing the player spot
    n.anim = 'idle'; n.taskKind = 'idle'; n.cargo = null; n.tx = n.x; n.tz = n.z; n.jobT = 999; n.workT = 999;
    // 4.6 m in front and 1.3 m to the side, so the hero does not stand between the camera and the villager
    const px = n.x + Math.sin(n.yaw) * 4.6 + Math.cos(n.yaw) * 1.3;
    const pz = n.z + Math.cos(n.yaw) * 4.6 - Math.sin(n.yaw) * 1.3;
    p.x = px; p.z = pz; p.y = tf.heightAt(px, pz) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(n.x - px, n.z - pz), pitch: -0.12 });
    await new Promise((res) => setTimeout(res, 2500));
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse { visibility: hidden !important; }';
    document.head.appendChild(st);
    await new Promise((res) => setTimeout(res, 300));
    return { id: n.id, prof: n.profession, d: Math.hypot(n.x - p.x, n.z - p.z) };
  });
  expect(r).not.toBeNull();
  await page.screenshot({ path: `docs/shots/world-npc-ingame-${SHOT}-956x440.png` });
  console.log(JSON.stringify(r));
  await browser.close();
});
