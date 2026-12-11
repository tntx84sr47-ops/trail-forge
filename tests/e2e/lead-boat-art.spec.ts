import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's MARINE-16 rowboat / ferry art on the live boats of the Moontrail world; ?marine16=0 keeps the old boats. */
for (const [name, q] of [['art', '?world=2'], ['legacy', '?world=2&marine16=0']] as const) {
  test(`boats ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; });
    await page.waitForTimeout(1500);
    const b = await page.evaluate(() => { const bs = (window as any).__tf.state.boats ?? []; return bs[0] ? { n: bs.length, x: bs[0].x, y: bs[0].y, z: bs[0].z, yaw: bs[0].yaw } : { n: 0 }; });
    console.log(name, JSON.stringify(b));
    expect(b.n).toBeGreaterThan(0);
    await page.evaluate((b: any) => {
      const tf = (window as any).__tf; const p = tf.state.player.position;
      p.x = b.x + 9; p.z = b.z + 9; p.y = tf.game.heightAt(p.x, p.z) + 1; tf.state.player.yaw = Math.atan2(b.x - p.x, b.z - p.z);
      tf.camAt([b.x + 4.5, b.y + 2.2, b.z + 4.5], [b.x, b.y + 0.2, b.z]);
    }, b);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `docs/shots/lead-boat-${name}-956x440.png` });
    const has = await page.evaluate(() => !!(window as any).__tf.scene?.getObjectByName('marine16-opt-in'));
    console.log(name, 'candidate group present:', has);
    if (name === 'art') expect(has).toBe(true); else expect(has).toBe(false);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
