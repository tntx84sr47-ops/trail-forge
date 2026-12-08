/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W47 (S-3c89c35) in the real client: a child whose Adam and Jacqueline wandered off opens the world map and
 * sees them, with their names (v2 and v1). `?jac=1` brings Jacqueline back (the live client hides her for now).
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w47-map-companions-956x440.png (v2).
 */
for (const wv of [2, 1] as const) {
  test(`world v${wv}: Adam and Jacqueline are on the child's map`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=${wv}&jac=1`);
    await page.waitForTimeout(2000);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      tf.command({ type: 'setChildMode', on: true });
    });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    // while the map is open the game keeps them where they are: put them 130–170 m away (a tap-to-walk away), every frame
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      const put = () => {
        Object.assign(tf.state.companion, { x: p.x + 160, z: p.z + 60, carried: false });
        const j = tf.state.companions.jacqueline;
        Object.assign(j, { x: p.x - 120, z: p.z - 110, present: true, controller: 'ai' });
        (window as any).__w47 = requestAnimationFrame(put);
      };
      put();
    });
    await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.companions === 'adam,jacqueline', null, { timeout: 15_000 });
    await page.waitForTimeout(600);
    if (wv === 2) await page.screenshot({ path: 'docs/shots/world-w47-map-companions-956x440.png' });
    // back beside the child: not drawn over the «You» arrow
    await page.evaluate(() => {
      cancelAnimationFrame((window as any).__w47);
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      const put = () => {
        Object.assign(tf.state.companion, { x: p.x + 1, z: p.z + 1 });
        Object.assign(tf.state.companions.jacqueline, { x: p.x - 1, z: p.z - 1 });
        (window as any).__w47 = requestAnimationFrame(put);
      };
      put();
    });
    await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.companions === '', null, { timeout: 15_000 });
    await browser.close();
  });
}
