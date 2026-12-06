import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS I6: station unlocks. Before I6 the furnace-gated recipes (ingot, brick, cabin, door lock, workbench 2) could never be
 * crafted. In the real client: a world without a furnace (the village workbench stays: NPC villages rebuild it) → a
 * workbench and a furnace are placed next to the hero → the "New recipes unlocked: 5" toast shows and an ingot is crafted; then the tool/gear chain axe → pick → boots at the workbench.
 * Chromium at 956x440 with touch; not a physical iPhone.
 */
test('I6: a furnace opens its recipes; craft ingot and the chain axe → pick → boots', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const before = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.builds = st.builds.filter((b: any) => !/furnace/.test(b.id));
    const gated = ['craft_ingot', 'craft_brick', 'craft_cabin', 'craft_door_lock', 'craft_workbench_2'];
    st.unlockedRecipes = st.unlockedRecipes.filter((id: string) => !gated.includes(id));
    return gated.filter((id) => st.unlockedRecipes.includes(id)).length;
  });
  expect(before).toBe(0);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const p = st.player.position;
    st.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 2, y: p.y, z: p.z, rot: 0 });
    st.builds.push({ uid: 'e2e_fu', id: 'furnace', mat: 'stone', x: p.x - 2, y: p.y, z: p.z, rot: 0 });
  });
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/New recipes unlocked: \d+|Открыты новые рецепты: \d+/.test(text)).toBe(true); // count grows with the catalog (was 5)
  await page.screenshot({ path: 'docs/shots/items-i6-recipes-unlocked-956x440.png' });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const plain = (id: string) => st.inventory.filter((x: any) => x.id === id && x.uid === undefined).reduce((s: number, x: any) => s + x.qty, 0);
    const units = (id: string) => st.inventory.filter((x: any) => x.id === id).reduce((s: number, x: any) => s + (x.uid !== undefined ? 1 : x.qty), 0);
    for (const [id, n] of [['scrap', 40], ['charcoal', 5], ['wood', 20], ['hide', 10]] as const) {
      const row = st.inventory.find((x: any) => x.id === id && x.uid === undefined && x.g === undefined && x.dur === undefined);
      if (row) row.qty += n;
      else st.inventory.push({ id, qty: n });
    }
    const out: Record<string, number> = {};
    tf.command({ type: 'craft', recipeId: 'craft_ingot' });
    out.ingot = plain('ingot');
    for (const [rid, id] of [['craft_axe', 'axe'], ['craft_pick', 'pick'], ['craft_trail_boots', 'trail_boots']]) {
      const n0 = units(id);
      tf.command({ type: 'craft', recipeId: rid });
      out[id] = units(id) - n0;
    }
    out.unlocked = ['craft_ingot', 'craft_brick', 'craft_cabin', 'craft_door_lock', 'craft_workbench_2'].filter((id) => st.unlockedRecipes.includes(id)).length;
    return out;
  });
  console.log('I6', JSON.stringify(r));
  expect(r.unlocked).toBe(5);
  expect(r.ingot).toBeGreaterThan(0);
  expect(r.axe).toBe(1);
  expect(r.pick).toBe(1);
  expect(r.trail_boots).toBe(1);
  await browser.close();
});
