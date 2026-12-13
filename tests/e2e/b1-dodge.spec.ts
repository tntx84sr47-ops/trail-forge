/* C-B1j — in the real client (Family, 956x440) a wolf winds up at the hero; the hero steps 2.2 m back during the
   wind-up; the strike misses, the rules emit mob:dodged and the banner praises the dodge. Shot:
   docs/shots/cb1j-dodge-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('C-B1j: stepping out of a wolf wind-up is praised in Family', async () => {
  test.setTimeout(240_000); // SwiftShader: game time runs slower than wall time here
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40;
    p.z -= 25;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.25 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const x = p.x + Math.sin(0.6) * 2.6;
    const z = p.z + Math.cos(0.6) * 2.6;
    st.combat.mobs.push({ uid: 'cb1j_0', id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: 0.6 + Math.PI, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x, z }, target: st.activeId });
  });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  // wait for the wind-up, then step straight back from the wolf
  await page.waitForFunction(() => (window as any).__tf.state.combat.mobs.find((m: any) => m.uid === 'cb1j_0')?.mode === 'telegraph', null, { timeout: 90_000, polling: 30 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
    const w = st.combat.mobs.find((m: any) => m.uid === 'cb1j_0');
    const p = st.player.position;
    const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1;
    p.x += (dx / d) * 2.2;
    p.z += (dz / d) * 2.2;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => ((window as any).__tfB1.dodge?.shown ?? 0) > 0, null, { timeout: 90_000, polling: 30 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click(); // the story card would cover the scene
    if (st.quests?.scenes) st.quests.scenes.length = 0;
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/cb1j-dodge-956x440.png' });
  const d = await page.evaluate(() => (window as any).__tfB1.dodge as { events: number; shown: number; last: string });
  console.log('C-B1j dodge', d);
  expect(d.shown).toBe(1);
  expect(d.last).toMatch(/Dodged|Увернулся/);
  await browser.close();
});
