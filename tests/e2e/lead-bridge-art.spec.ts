import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Regional bridge art (gfx/regional-crossings) on the story bridge of a Moontrail world; ?bridgeart=0 keeps the boxes. */
for (const [name, q] of [['art', '?world=2'], ['boxes', '?world=2&bridgeart=0']] as const) {
  test(`bridge ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); });
    await page.waitForTimeout(1500);
    const b = await page.evaluate(() => (window as any).__tfBridges.find((q: any) => q.length > 6 && q.length < 25));
    expect(Number.isFinite(b.x)).toBe(true);
    await page.evaluate((b) => {
      const tf = (window as any).__tf; const a = b.yaw + Math.PI / 2 + 0.5; const d = 9;
      const p = tf.state.player.position;
      p.x = b.x + Math.sin(a) * d; p.z = b.z + Math.cos(a) * d; p.y = tf.game.heightAt(p.x, p.z) + 1;
      tf.state.player.yaw = Math.atan2(b.x - p.x, b.z - p.z);
    }, b);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/shots/lead-bridge-${name}-956x440.png` });
    expect(errs).toEqual([]);
    await browser.close();
  });
}
