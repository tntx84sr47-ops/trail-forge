import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The sculpted face + hair follow the creator's look (hair style, colour, skin, gender); beard stays legacy; ?heroart=0 keeps the old head. */
const LOOKS: [string, any][] = [
  ['default', {}],
  ['long-outfit', { top: 'long', bottom: 'jeans', shoes: 'boots', topColor: '#c4553a' }],
  ['woman-long-hair', { gender: 'female', hairStyle: 'long', hairColor: '#a8742f', skin: 2 }],
  ['beard-bun', { hairStyle: 'bun', beard: 'full', skin: 3 }],
];
test('hero head follows the look', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.command({ type: 'openPanel', panel: 'hero' }); // the editor boom: the hero close, left third
  });
  for (const [name, look] of LOOKS) {
    await page.evaluate((look) => { const tf = (window as any).__tf; tf.state.heroLook = { ...tf.state.heroLook, ...look }; }, look);
    await page.waitForTimeout(2600);
    await page.evaluate(() => { (window as any).__tf.state.panel = 'hero'; });
    await page.screenshot({ path: name === 'default' || name === 'woman-long-hair' ? `docs/shots/lead-hero-head-${name}-956x440.png` : `test-results/lead-hero-head-${name}.png` });
  }
  const st = await page.evaluate(() => (window as any).__tfHeroArt);
  console.log('heads', JSON.stringify(st));
  expect(st.heads).toBeGreaterThanOrEqual(4);
  expect(errs).toEqual([]);
  await browser.close();
});
