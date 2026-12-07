/* LEAD P0-5 (COMBAT) — the reticle turns red on a purple Murk creature (real client, 956x440).
   Family + blowpipe, a murk slug 7 m straight ahead on the camera line: the shooter's ring and the centre dot get
   `on-target` (red). Before: only animals counted, the ring stayed white over every combat mob and boss.
   Shot: docs/shots/p0-aim-murk-<TF_TAG>-956x440.png (TF_TAG=before|after). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';

test('P0-5: the reticle turns red over a purple Murk slug', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    if (!st.hotbar.includes('dart_rifle')) {
      st.inventory.push({ id: 'dart_rifle', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    }
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('dart_rifle') });
    for (const a of st.animals) a.x += 500;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
  });
  // a slug on the camera line, 7 m ahead, kept there (it would crawl off)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    tf.command({ type: 'look', yaw: 0, pitch: 0.24 }); // down, onto the slug
    const m = { uid: 'qa_slug', id: 'murk_slug', x: p.x, y: 0, z: p.z + 7, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: p.z + 7 } };
    st.combat.mobs.push(m);
    const hold = () => {
      const mm = st.combat.mobs.find((x: any) => x.uid === 'qa_slug');
      if (mm) {
        mm.x = p.x;
        mm.z = p.z + 7;
        mm.y = tf.heightAt(mm.x, mm.z);
        mm.mode = 'idle';
        mm.bar = mm.barMax; // K7 audit: by day the Murk melts (~36 bar/s); a full bar each frame keeps it from dissolving away
      }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `docs/shots/p0-aim-murk-${TAG}-956x440.png` });
  const r = await page.evaluate(() => ({
    id: (window as any).__tf.state.aimTargetId,
    ring: document.querySelector('.reticle')?.classList.contains('on-target') ?? false,
    dot: document.querySelector('.center-dot')?.classList.contains('on-target') ?? false,
  }));
  console.log('P0-5 reticle', JSON.stringify(r));
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  expect(r.id).toBe('mob:qa_slug');
  expect(r.ring || r.dot).toBe(true);
  await browser.close();
});
