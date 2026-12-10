import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Workshop art (ChatGPT's layer) on built workbench / furnace / campfire in the live game; off with ?workshopart=0. */
for (const [name, q] of [['on', ''], ['off', '?workshopart=0']] as const) {
  test(`workshop art ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); (window as any).__tf.goCamp(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
    await page.waitForTimeout(1200);
    for (let k = 0; k < 8; k++) {
      await page.evaluate((k) => {
        const tf = (window as any).__tf; const p = tf.state.player.position; const yaw = (k * Math.PI) / 4; tf.state.player.yaw = yaw;
        tf.state.builds = tf.state.builds.filter((x: any) => !String(x.uid).startsWith('w'));
        const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
        const b = (id: string, f: number, s: number) => tf.state.builds.push({ uid: 'w' + id, id, mat: 'wood', x: p.x + fx * f + sx * s, y: p.y, z: p.z + fz * f + sz * s, rot: yaw });
        b('workbench', 2.6, -1.3); b('furnace', 2.8, 0.3); b('campfire', 2.8, 1.6);
      }, k);
      if (k === 0) await page.evaluate(() => { (window as any).__tf.state.craftQueue = [{ recipeId: 'craft_axe', qty: 1, progress: 1.2, duration: 3 }]; });
      await page.waitForTimeout(1500);
      if (k === 0 && name === 'on') expect((await page.evaluate(() => (window as any).__tfWorkshopArt)).piece).toBeGreaterThan(0); // the axe blank lies on the bench
      await page.screenshot({ path: k === 0 && name === 'on' ? 'docs/shots/lead-workpiece-956x440.png' : `test-results/lead-workshop-art-${name}-${k}.png` });
    }
    expect(errs).toEqual([]);
    await browser.close();
  });
}
