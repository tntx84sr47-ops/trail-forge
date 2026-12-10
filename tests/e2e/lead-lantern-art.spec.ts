import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ART-INT-3: the lake lantern stands at its site, cold; after the world flag it lights. On (default) and off (?lanterns=0). */
for (const [name, q] of [['on', ''], ['off', '?lanterns=0']] as const) {
  test(`lantern art ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
    await page.waitForTimeout(1500);
    const at = async (flag: boolean) => {
      await page.evaluate((flag) => {
        const tf = (window as any).__tf; const st = tf.state;
        const site = (window as any).__tfLanternArt?.sites?.lake ?? { x: 180, z: -120 };
        const bx = site.x + 7, bz = site.z + 7;
        st.player.position.x = bx; st.player.position.z = bz; st.player.position.y = tf.game.heightAt(bx, bz);
        st.player.yaw = Math.atan2(site.x - bx, site.z - bz);
        const gy = tf.game.heightAt(site.x, site.z); tf.camAt([site.x + 3, gy + 2.2, site.z + 4], [site.x, gy + 1.2, site.z]); // real shot: __tf.camAt pins the render camera
        if (st.quests) { st.quests.flags = st.quests.flags ?? {}; if (flag) st.quests.flags['unlock:lake_lantern'] = true; else delete st.quests.flags['unlock:lake_lantern']; }
      }, flag);
      await page.waitForTimeout(9000);
    };
    await at(false);
    const cold = await page.evaluate(() => (window as any).__tfLanternArt ?? null);
    if (name === 'on') { expect(cold?.built).toBeGreaterThan(0); expect(cold?.lit).toBe(0); }
    await page.screenshot({ path: `test-results/lead-lantern-art-${name}-cold.png` });
    await at(true);
    const warm = await page.evaluate(() => (window as any).__tfLanternArt ?? null);
    if (name === 'on') expect(warm?.lit).toBeGreaterThan(0);
    await page.screenshot({ path: `test-results/lead-lantern-art-${name}-lit.png` });
    await browser.close();
  });
}
