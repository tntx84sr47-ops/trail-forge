/* CQ3-3 + cues — Hardcore, real client (956x440): hammer in hand, a boar winds up right in front, a real tap on Strike
   knocks the wind-up out (the boar staggers) and the banner says "Wind-up knocked out!".
   Shot: docs/shots/cq3-hammer-interrupt-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ3-3: a hammer blow knocks a boar wind-up out, and the banner says so', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.combat.mobs.length = 0;
    // away from the start camp (its fire light makes creatures flee)
    const p0 = st.player.position;
    p0.x += 40;
    p0.z -= 25;
    p0.y = tf.heightAt(p0.x, p0.z) + 0.1;
    if (!st.inventory.some((r: any) => r.id === 'hammer')) st.inventory.push({ id: 'hammer', qty: 1 });
    if (!st.hotbar.includes('hammer')) tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'hammer' });
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('hammer') });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: st.player.position.x - 60, z: st.player.position.z - 60 });
  });
  // a boar 1.6 m in front, already winding up (held in the wind-up so the tap lands during it)
  const put = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const p = st.player.position;
      const yaw = st.player.yaw;
      const x = p.x + Math.sin(yaw) * 1.6;
      const z = p.z + Math.cos(yaw) * 1.6;
      st.combat.mobs = st.combat.mobs.filter((m: any) => m.uid !== 'qa_boar');
      st.combat.mobs.push({ uid: 'qa_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'telegraph', t: -6, bar: 4000, barMax: 4000, home: { x, z }, target: st.activeId, aim: { x, z, yaw: yaw + Math.PI } });
    });
  await put();
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLElement | null)?.hidden, null, { timeout: 8_000 });
  await put();
  const box = (await page.locator('#b1Strike').boundingBox())!;
  await tap(cdp, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await page.waitForFunction(() => (document.getElementById('b1DungeonBanner')?.textContent ?? '').includes('Wind-up knocked out'), null, { timeout: 5_000 });
  const s = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const b = st.combat.mobs.find((m: any) => m.uid === 'qa_boar');
    return { mode: b?.mode, lost: b ? b.barMax - b.bar : -1, banner: document.getElementById('b1DungeonBanner')?.textContent, cues: (window as any).__tfB1.cues };
  });
  console.log('CQ3-3 interrupt', s);
  await page.screenshot({ path: 'docs/shots/cq3-hammer-interrupt-956x440.png' });
  expect(s.mode).toBe('stagger');
  expect(s.lost).toBeGreaterThan(0);
  await browser.close();
});
