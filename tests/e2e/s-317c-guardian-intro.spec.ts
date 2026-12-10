/* S-317cbf1 — Hardcore, real client 956x440: coming near the Murk Guardian shows its name card and then its rule:
   "It fears light: two lights are needed — your lantern close by plus a lit brazier (stand by it 2 s) or a friend's
   lantern" (RU too). Shot: docs/shots/guardian-intro-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-317cbf1: the Murk Guardian card is followed by its two-lights rule', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.15, pitch: -0.12 });
    const bx = p.x + 2.5, bz = p.z + 10;
    st.combat.bosses = [{ uid: 'qa_guard', id: 'boss_murk_guardian', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_guard');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = 'idle'; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  const enc = () => page.evaluate(() => (window as any).__tfB1.encounter as { cards: number; lastCard: string; intros: number; lastIntro: string });
  await expect.poll(async () => (await enc()).cards, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  expect((await enc()).lastCard).toMatch(/Murk Guardian|Страж Хмари/);
  await expect.poll(async () => (await enc()).intros, { timeout: 60_000 }).toBe(1);
  expect((await enc()).lastIntro).toMatch(/two lights|два огня/);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 5_000 }).toMatch(/two lights|два огня/);
  await page.screenshot({ path: 'docs/shots/guardian-intro-956x440.png' });
  await browser.close();
});
