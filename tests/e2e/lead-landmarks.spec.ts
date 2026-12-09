import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Scenic landmark art beside the region finds of a Moontrail world (?landmarks=0 off). */
for (const [name, q] of [['on', '?world=2'], ['off', '?world=2&landmarks=0']] as const) {
  test(`landmarks ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({ worldV: (window as any).__tf.state.worldV, lm: (window as any).__tfLandmarks ?? null, finds: (window as any).__tfFinds?.spots?.length ?? 0 }));
    console.log(name, JSON.stringify(info));
    if (name === 'off') { expect(info.lm.total).toBe(0); await browser.close(); return; }
    expect(info.worldV).toBe(2);
    expect(info.lm.total).toBe(36 + 8); // beside the 36 finds + a stone arch at each of the 8 dungeon entrances
    const spot = await page.evaluate(() => (window as any).__tfFinds.spots[0]);
    for (let k = 0; k < 4; k++) {
      await page.evaluate(({ s, k }) => {
        const tf = (window as any).__tf; const a = (k * Math.PI) / 2;
        tf.state.player.position.x = s.x + Math.cos(a) * 14; tf.state.player.position.z = s.z + Math.sin(a) * 14;
        tf.state.player.position.y = tf.game.heightAt(tf.state.player.position.x, tf.state.player.position.z) + 1;
        tf.state.player.yaw = Math.atan2(s.x - tf.state.player.position.x, s.z - tf.state.player.position.z);
      }, { s: spot, k });
      await page.waitForTimeout(2200);
      await page.screenshot({ path: k === 3 ? "docs/shots/lead-landmarks-956x440.png" : `test-results/lead-landmarks-${k}.png` });
    }
    expect((await page.evaluate(() => (window as any).__tfLandmarks)).shown).toBeGreaterThan(0);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
