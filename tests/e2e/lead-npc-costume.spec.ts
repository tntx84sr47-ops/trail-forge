import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ART-INT-1: profession costumes on live villagers, on (default) and off (?npccostume=0). Shots at 956x440 around the lakeside village. */
for (const [name, q] of [['on', ''], ['off', '?npccostume=0']] as const) {
  test(`npc costume ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
    await page.waitForTimeout(2500);
    const made = await page.evaluate(() => (window as any).__tfNpcCostume?.made ?? 0);
    if (name === 'on') expect(made).toBeGreaterThan(0); else expect(made).toBe(0);
    for (let k = 0; k < 4; k++) {
      await page.evaluate((yaw) => {
        const tf = (window as any).__tf; const st = tf.game.state;
        st.player.yaw = yaw;
        const list = st.npcs.filter((x: any) => !x.hostile).slice(0, 4);
        list.forEach((m: any, i: number) => { const f = 1.9 + i * 0.35, sx = Math.cos(yaw), sz = -Math.sin(yaw); m.x = st.player.position.x + Math.sin(yaw) * f + (i - 1.5) * 0.55 * sx; m.z = st.player.position.z + Math.cos(yaw) * f + (i - 1.5) * 0.55 * sz; m.tx = m.x; m.tz = m.z; m.y = st.player.position.y; m.yaw = yaw + Math.PI; });
      }, (k * Math.PI) / 2);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `test-results/lead-npc-costume-${name}-${k}.png` });
    }
    await browser.close();
  });
}
