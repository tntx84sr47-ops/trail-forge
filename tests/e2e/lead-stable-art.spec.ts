import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Paddock fence + hitching rail art at a village stable (?crossart=0 keeps the boxes). */
for (const [name, q] of [['art', '?world=2'], ['boxes', '?world=2&crossart=0']] as const) {
  test(`stable ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; });
    await page.waitForTimeout(1500);
    const s = await page.evaluate(() => { const l = (window as any).__tf.state.horseLife?.stables; return l?.[0] ?? null; });
    console.log(name, JSON.stringify(s));
    expect(s).not.toBeNull();
    await page.evaluate((s) => {
      const tf = (window as any).__tf; const a = s.yaw + 0.6; const d = 11;
      const p = tf.state.player.position;
      p.x = s.x + Math.sin(a) * d; p.z = s.z + Math.cos(a) * d; p.y = tf.game.heightAt(p.x, p.z) + 1;
      tf.state.player.yaw = Math.atan2(s.x - p.x, s.z - p.z);
    }, s);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/shots/lead-stable-${name}-956x440.png` });
    console.log(JSON.stringify(await page.evaluate(() => ({ st: (window as any).__tfStables, pa: (window as any).__tfPasture }))));
    expect(errs).toEqual([]);
    await browser.close();
  });
}
