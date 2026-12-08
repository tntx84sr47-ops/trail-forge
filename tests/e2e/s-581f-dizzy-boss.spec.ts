/* S-581f045 — Family: a staggered boss is dizzy too (slow wobble + a big ring of stars), real client 956x440. A Tinnik is
   held in 'stagger' 9 m ahead (what a net or lasso does to it); in Hardcore the same stagger is not dizzy.
   Shot: docs/shots/dizzy-boss-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-581f045: a staggered boss wobbles dizzily in Family, not in Hardcore', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,#b1DungeonBanner,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    const bx = p.x + 2, bz = p.z + 9;
    st.combat.bosses = st.combat.bosses ?? [];
    st.combat.seq = (st.combat.seq ?? 0) + 1;
    st.combat.bosses.push({ uid: 'qa_tinnik', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'stagger', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 0, cur: null, home: { x: bx, z: bz }, hits: 0 });
    tf.command({ type: 'look', yaw: 0, pitch: -0.35 });
    const hold = () => {
      const b = st.combat.bosses.find((q: any) => q.uid === 'qa_tinnik');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.mode = 'stagger'; b.t = 0.3; b.yaw = Math.PI; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.bossDizzy.active), { timeout: 60_000 }).toBe(1);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/dizzy-boss-956x440.png' });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.bossDizzy.active), { timeout: 15_000 }).toBe(0);
  await browser.close();
});
