/* S-f599e7d — "tell where the sling is" (real client, 956x440, a fresh device). No sling in the bag or on the hotbar,
   a creature 8 m away: the first-fight hint shows first, then (after it) the banner says where the sling comes from, once.
   Also checks the K18 fix: the weapon chip's maxWidth / nowrap are in force again. Shot: docs/shots/sling-where-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-f599e7d: where the sling comes from, after the first-fight hint', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.inventory = st.inventory.filter((r: any) => r.id !== 'sling');
    st.hotbar = st.hotbar.map((h: any) => (h === 'sling' ? null : h));
    st.combat.mobs.length = 0;
    const p = st.player.position;
    st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x: p.x, y: tf.heightAt(p.x, p.z + 8), z: p.z + 8, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: p.z + 8 } });
    const hold = () => {
      const m = st.combat.mobs.find((x: any) => x.uid === 'qa_wolf');
      if (m) { m.x = p.x; m.z = p.z + 8; m.mode = 'idle'; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.weapon.hints), { timeout: 10_000 }).toBe(1);
  await page.waitForTimeout(2000);
  expect(await page.locator('#b1DungeonBanner').textContent()).not.toMatch(/sling|пращ/i); // the hint is not cut short
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 15_000 }).toMatch(/No sling\? Make one at the .+: .+ \+ .+|Нет пращи/);
  console.log('sling line:', await page.locator('#b1DungeonBanner').textContent());
  await page.screenshot({ path: 'docs/shots/sling-where-956x440.png' });
  const chip = await page.evaluate(() => { const e = document.getElementById('b1WeaponChip'); return e ? { mw: e.style.maxWidth, ws: e.style.whiteSpace } : null; });
  if (chip) expect(chip).toEqual({ mw: '46vw', ws: 'nowrap' });
  await browser.close();
});
