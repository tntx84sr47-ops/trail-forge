/* S-d037c76 — Family, real client 956x440: coming near a puzzle boss (the Mirror Keeper, the Lost Lights Turtle) shows
   its name card and then its rule (no weapons; mirrors 2 s each / five lights). RU for the Turtle, EN for the Keeper.
   Shots: docs/shots/puzzle-intro-{mirror,turtle}-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const CASES = [
  { id: 'boss_mirror_keeper', shot: 'mirror', lang: 'en', card: /Mirror Keeper/, rule: /2 s at each of the three mirrors/ },
  { id: 'boss_lost_lights_turtle', shot: 'turtle', lang: 'ru', card: /Черепаха/, rule: /пять потерянных огоньков/ },
] as const;

for (const c of CASES) {
  test(`S-d037c76: the ${c.shot} card is followed by its rule (${c.lang})`, async () => {
    test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), c.lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
    await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate((id) => {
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
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.15, pitch: -0.12 });
    const bx = p.x + 2.5, bz = p.z + 10;
    st.combat.bosses = [{ uid: 'qa_guard', id, x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_guard');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = 'idle'; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  }, c.id);
  const enc = () => page.evaluate(() => (window as any).__tfB1.encounter as { cards: number; lastCard: string; intros: number; lastIntro: string });
  await expect.poll(async () => (await enc()).cards, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  expect((await enc()).lastCard).toMatch(c.card);
  await expect.poll(async () => (await enc()).intros, { timeout: 60_000 }).toBe(1);
  expect((await enc()).lastIntro).toMatch(c.rule);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 5_000 }).toMatch(c.rule);
  await page.screenshot({ path: `docs/shots/puzzle-intro-${c.shot}-956x440.png` });
  await browser.close();
});
}
