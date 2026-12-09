import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** NPC face art in the live game: villagers standing in front of the hero, art on (default) and off (?npcfaces=0). */
for (const [name, q] of [['on', ''], ['off', '?npcfaces=0']] as const) {
  test(`npc faces ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
    await page.waitForTimeout(1500);
    let n = 0;
    for (let k = 0; k < 8; k++) {
      n = await page.evaluate((yaw) => {
        const tf = (window as any).__tf; const st = tf.game.state;
        st.player.yaw = yaw;
        const list = st.npcs.filter((x: any) => !x.hostile).slice(0, 4);
        list.forEach((m: any, i: number) => { const f = 1.9 + i * 0.35, sx = Math.cos(yaw), sz = -Math.sin(yaw); m.x = st.player.position.x + Math.sin(yaw) * f + (i - 1.5) * 0.55 * sx; m.z = st.player.position.z + Math.cos(yaw) * f + (i - 1.5) * 0.55 * sz; m.tx = m.x; m.tz = m.z; m.y = st.player.position.y; m.yaw = yaw + Math.PI; });
        return list.length;
      }, (k * Math.PI) / 4);
      expect(n).toBeGreaterThan(0);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `test-results/lead-npc-faces-${name}-${k}.png` });
    }
    await browser.close();
  });
}
