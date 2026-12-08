import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS RANGED-1 R-I1 at 956x440 (SwiftShader: layout only, no phone claim): the craft menu's Tools tab shows the short
 * bow and blunt arrows in a Family world and hides the broadhead arrows; in a Hardcore world the broadheads are there.
 * Crafting the bow with a real tap puts a bow in the bag.
 */
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('R-I1: bow + blunt arrows in Family, broadheads only in Hardcore (956x440)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.familyMode = true;
    for (const id of ['wood', 'stone', 'fiber', 'hide']) {
      const r = st.inventory.find((x: { id: string; uid?: string }) => x.id === id && !x.uid);
      if (r) r.qty = 40;
      else st.inventory.push({ id, qty: 40 });
    }
    const p = st.player.position;
    st.builds.push({ uid: 'ri1_bench', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 });
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  // S-59456e1: c23a544f moved bow / arrows / crossbow from Tools into the Weapons tab
  await page.waitForSelector('#panel [data-ctab="weapons"]', { timeout: 15_000 });
  await page.locator('#panel [data-ctab="weapons"]').click();
  await expect(page.locator('#panel [data-rid="craft_bow"]')).toBeVisible();
  await expect(page.locator('#panel [data-rid="craft_blunt_arrow"]')).toHaveCount(1);
  await expect(page.locator('#panel [data-rid="craft_arrow"]')).toHaveCount(0);

  await page.locator('#panel [data-rid="craft_bow"]').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-ri1-bow-family-956x440.png' });
  await page.locator('#panel [data-make]').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { id: string }) => r.id === 'bow')), { timeout: 30_000 })
    .toBe(true);

  // a Hardcore world: the broadheads appear
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.state.familyMode = false;
    tf.state.parental = { ...(tf.state.parental ?? {}), hardcoreUnlocked: true };
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  await page.waitForSelector('#panel [data-ctab="weapons"]', { timeout: 15_000 });
  await page.locator('#panel [data-ctab="weapons"]').click();
  await expect(page.locator('#panel [data-rid="craft_arrow"]')).toHaveCount(1);
  expect(errs).toEqual([]);
  await browser.close();
});
