import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * COMBAT K9 (with ITEMS I-D3b): the sling is graded gear. In the real client a sling crafted at a workbench comes out
 * as a unique graded row (uid, grade, durability), held as the instance whose grade reaches the throw, and the grade
 * toast shows. Chromium at 956x440 with touch; not a physical iPhone. Shot: docs/shots/k9-graded-sling-956x440.png.
 */
test('K9: a sling is crafted with a quality grade and is the held instance (956x440)', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.inventory = st.inventory.filter((x: any) => x.id !== 'sling');
    for (const id of ['rope', 'leather']) {
      const row = st.inventory.find((x: any) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (row) row.qty += 5;
      else st.inventory.push({ id, qty: 5 });
    }
    const p = st.player.position;
    st.builds.push({ uid: 'k9_wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 });
    tf.command({ type: 'craft', recipeId: 'craft_sling' });
    const v = st.inventory.filter((x: any) => x.id === 'sling' && x.uid !== undefined);
    return { rows: v.map((x: any) => ({ g: x.g, dur: x.dur, eq: x.eq })) };
  });
  console.log('K9 sling', JSON.stringify(r));
  expect(r.rows.length).toBe(1);
  expect(typeof r.rows[0]!.g).toBe('number');
  expect(r.rows[0]!.dur).toBeGreaterThanOrEqual(100);
  expect(r.rows[0]!.eq).toBe(1); // the crafted sling is the held instance: its grade reaches the throw (CQ3)
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/Crafted: .* grade|Создано: .* качество/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/k9-graded-sling-956x440.png' });
  await browser.close();
});
