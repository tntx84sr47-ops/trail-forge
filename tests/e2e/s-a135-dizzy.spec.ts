/* S-a135b8e — Family: a staggered boar is dizzy (slow wobble + small stars above it), real client 956x440. The test holds
   a boar 4 m ahead in 'stagger' (what a tree, a person, a sling stone or a net does to it) and checks the dizzy clock; in
   Hardcore the same stagger is not dizzy. Shot: docs/shots/dizzy-boar-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-a135b8e: a staggered boar wobbles dizzily in Family, not in Hardcore', async () => {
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
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.15 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const x = p.x + 0.8, z = p.z + 4.5;
    st.combat.mobs.push({ uid: 'qa_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: Math.PI / 2, mode: 'stagger', t: 0, bar: 60, barMax: 60, home: { x, z }, target: null });
    const hold = () => {
      const m = st.combat.mobs.find((q: any) => q.uid === 'qa_boar');
      if (m) { m.x = x; m.z = z; m.y = tf.heightAt(x, z); m.mode = 'stagger'; m.t = 0.2; m.yaw = Math.PI / 2; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.dizzy.active), { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/dizzy-boar-956x440.png' });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.dizzy.active), { timeout: 10_000 }).toBe(0);
  await browser.close();
});
