/* S-73dcffc — a rematch boss's name card says its tier (real client, 956x440): a Tinnik spawned as rematch 2 shows
   "Tinnik, keeper of the mud · rematch 2 — calm it together" when the player comes near (Family, EN).
   Shot: docs/shots/rematch-card-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-73dcffc: the rematch tier is on the boss name card', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.combat.mobs.length = 0;
    const bx = p.x + 2, bz = p.z + 9;
    st.combat.bosses = st.combat.bosses ?? [];
    st.combat.bosses.push({ uid: 'qa_tin2', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 0, cur: null, home: { x: bx, z: bz }, hits: 0, tier: 2 });
    tf.command({ type: 'look', yaw: 0, pitch: -0.35 });
    const hold = () => {
      const b = st.combat.bosses.find((q: any) => q.uid === 'qa_tin2');
      if (b) { b.x = bx; b.z = bz; b.mode = 'idle'; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.encounter.lastCard as string), { timeout: 20_000 }).toMatch(/rematch 2|реванш 2/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/rematch-card-956x440.png' });
  await browser.close();
});
