import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The rider sits on the saddle of a small and of a tall horse (side view, free camera). */
for (const [name, height] of [['small', 1.4], ['tall', 1.72]] as const) {
  test(`rider on a ${name} horse`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate((height) => {
      const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
      const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
      tf.command({ type: 'callHorse' });
      (window as any).__height = height;
    }, height);
    await page.waitForTimeout(4500);
    await page.evaluate(() => {
      const tf = (window as any).__tf; const h = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      const ids = tf.state.horseLife?.ids ?? (tf.state.horseLife = { ids: {} }).ids;
      ids[h.id] = { ...(ids[h.id] ?? {}), coat: 'bay', marking: 'none', height: (window as any).__height, build: 0.5 };
      h.x = 41.2; h.z = 40.8; h.y = tf.game.heightAt(h.x, h.z);
      tf.command({ type: 'mount' });
    });
    await page.waitForTimeout(3000);
    await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; tf.camAt([p.x + 6.2, p.y + 0.5, p.z], [p.x, p.y + 0.35, p.z]); });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `docs/shots/lead-ride-${name}-956x440.png` });
    expect(await page.evaluate(() => (window as any).__tf.state.horses.some((h: any) => h.mounted))).toBe(true);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
