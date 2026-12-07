import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS I-D3b: the bow is graded gear. In the real client a bow crafted at a workbench comes out as a unique graded row
 * (uid, grade, durability) and the grade toast shows; an old plain bow row stays valid. Chromium at 956x440 with touch;
 * not a physical iPhone.
 */
test('I-D3b: a bow is crafted with a quality grade (956x440)', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    for (const id of ['wood', 'fiber']) {
      const row = st.inventory.find((x: any) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (row) row.qty += 30;
      else st.inventory.push({ id, qty: 30 });
    }
    const p = st.player.position;
    st.builds.push({ uid: 'id3b_wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 });
    const before = st.inventory.filter((x: any) => x.id === 'bow').length;
    tf.command({ type: 'craft', recipeId: 'craft_bow' });
    const v = st.inventory.filter((x: any) => x.id === 'bow' && x.uid !== undefined);
    return { before, rows: v.map((x: any) => ({ g: x.g, dur: x.dur, uid: !!x.uid, eq: x.eq })) };
  });
  console.log('I-D3b bow', JSON.stringify(r));
  expect(r.rows.length).toBeGreaterThan(0);
  const last = r.rows[r.rows.length - 1]!;
  expect(typeof last.g).toBe('number');
  expect(last.dur).toBeGreaterThanOrEqual(100);
  expect(r.rows.filter((x) => x.eq === 1).length).toBe(1); // the crafted bow is the held instance: its grade reaches the shot
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/Crafted: .* grade|Создано: .* качество/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-id3b-bow-graded-956x440.png' });
  await browser.close();
});
