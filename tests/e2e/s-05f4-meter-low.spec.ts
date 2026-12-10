/* S-05f4d6a — real client 956x440, Family, Low graphics (headless renders in software, so the profile is soft): the
   meter ring over Tinnik's head is drawn ×1.3 (thicker band), still above its head. Shot: docs/shots/meter-low-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-05f4d6a: the boss meter ring is thicker on Low graphics', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightAid', '1');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.05, pitch: -0.5 }); // look up: the ring over the head comes below the top banner
    const bx = p.x + 0.8, bz = p.z + 12;
    st.combat.bosses = [{ uid: 'qa_sd', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'approach', t: 0, bar: 6e5, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    (window as any).__qaMode = 'approach';
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_sd');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = (window as any).__qaMode; b.t = 0.3; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await page.waitForTimeout(2500);
  const look = await page.evaluate(() => {
    const st = { ...(window as any).__tfB1.meterBoost };
    let scale = -1;
    for (const l of (window as any).__tfB1.layers()) l.traverse?.((o: any) => { if (o.geometry?.type === 'PlaneGeometry' && o.material?.uniforms?.value && o.material?.uniforms?.mode && o.parent?.name === 'boss_tinnik') scale = o.scale.x; });
    return { st, scale };
  });
  console.log('meter', JSON.stringify(look));
  expect(look.st.low).toBe(true);
  expect(look.scale).toBeCloseTo(1.3, 3);
  await page.screenshot({ path: 'docs/shots/meter-low-956x440.png' });
  await browser.close();
});
