/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-C3c in the real game: a village house takes damage (hp lowered here the way a raid does it; the rules'
 * damage itself is not part of this stage) and sheds wall chunks (2.5D Voronoi pieces, three-pinata) from the side the
 * player sees; they fall, rest and sink away. Cosmetic only. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-wc3c-wall-chunks-956x440.png.
 */
test('a damaged village house sheds wall chunks', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const B = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    for (const v of tf.state.villages) {
      const b = v.buildings.find((x: any) => x.type === 'house' && x.stage === 'done' && !x.landmark);
      if (!b) continue;
      const p = tf.state.player.position;
      const a = 0.7;
      p.x = b.x + Math.sin(a) * 8;
      p.z = b.z + Math.cos(a) * 8;
      p.y = tf.heightAt(p.x, p.z) + 1;
      return { v: v.id, id: b.id, x: b.x, z: b.z, hp: b.hp, maxHp: b.maxHp, yaw: a + Math.PI };
    }
    return null;
  });
  console.log('W-C3c house', JSON.stringify(B));
  expect(B).toBeTruthy();
  await page.evaluate(() => {
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
  });
  const look = (b: any) => page.evaluate((b: any) => {
    const tf = (window as any).__tf;
    tf.command({ type: 'look', yaw: b.yaw, pitch: -0.12 });
    tf.state.player.yaw = b.yaw;
  }, b);
  for (let i = 0; i < 20; i++) {
    await look(B);
    await page.waitForTimeout(100);
  }
  // three hits of 12 % each, half a second apart (wait for the pieces to be made at start-up first)
  await page.waitForFunction(() => true);
  for (let k = 0; k < 3; k++) {
    await page.evaluate((b: any) => {
      const tf = (window as any).__tf;
      const h = tf.state.villages.find((v: any) => v.id === b.v).buildings.find((x: any) => x.id === b.id);
      h.hp = Math.max(1, h.hp - h.maxHp * 0.12);
    }, B);
    for (let i = 0; i < 5; i++) {
      await look(B);
      await page.waitForTimeout(100);
    }
  }
  await page.screenshot({ path: 'docs/shots/world-wc3c-wall-chunks-956x440.png' });
  const st = await page.evaluate(() => ({ ...(window as any).__tfWallChunks }));
  console.log('W-C3c', JSON.stringify(st));
  expect(st.sheds, 'the house shed chunks').toBeGreaterThanOrEqual(2);
  expect(st.pieces).toBeGreaterThanOrEqual(10);
  await browser.close();
});
