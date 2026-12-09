import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** S-79d10da: the Craft window opens on "Can make" (a short list) when something is makeable, else on All; a recipe asked by name keeps All. */
test('craft opens on Can make with materials, on All with nothing', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const t = (window as any).__tf;
    if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
    if (t.state.story) t.state.story.card = null;
    t.state.inventory.length = 0; // nothing in the bag
    const p = t.state.player.position;
    t.state.builds.push({ uid: 'wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 });
    t.command({ type: 'openPanel', panel: 'craft' });
  });
  await page.waitForSelector('#panel [data-ctab]', { timeout: 20_000 });
  const tab0 = await page.evaluate(() => document.querySelector('#panel .cs-tab.on')?.getAttribute('data-ctab'));
  expect(tab0, 'empty bag: All').toBe('all');
  const tiles0 = await page.evaluate(() => document.querySelectorAll('#panel .cs-tile').length);
  await page.evaluate(() => { const t = (window as any).__tf; t.command({ type: 'openPanel', panel: null }); t.state.inventory.push({ id: 'wood', qty: 40 }, { id: 'fiber', qty: 40 }, { id: 'stone', qty: 40 }, { id: 'scrap', qty: 20 }); });
  await page.waitForTimeout(400);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForSelector('#panel [data-ctab]', { timeout: 20_000 });
  const tab1 = await page.evaluate(() => document.querySelector('#panel .cs-tab.on')?.getAttribute('data-ctab'));
  expect(tab1, 'with materials: Can make').toBe('can');
  const tiles1 = await page.evaluate(() => document.querySelectorAll('#panel .cs-tile').length);
  expect(tiles1).toBeGreaterThan(0);
  expect(tiles1, 'the short list').toBeLessThan(tiles0);
  await page.screenshot({ path: 'docs/shots/lead-craft-opens-956x440.png' });
  await browser.close();
});
