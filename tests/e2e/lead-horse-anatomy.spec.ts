import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's anatomical horse (body, head, legs, mane) on the live horse; ?horseart=0 keeps the sphere horse. */
for (const [name, q] of [['art', '?jac=0'], ['legacy', '?jac=0&horseart=0']] as const) {
  test(`horse anatomy ${name}`, async () => {
    test.setTimeout(180_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => {
      const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
      tf.command({ type: 'callHorse' });
    });
    await page.waitForTimeout(6000);
    console.log(name, JSON.stringify(await page.evaluate(() => (window as any).__tfHorseAnatomy)));
    // look for open ground: try spots, keep the one whose camera frame has fewest trees nearby (cheap: just shoot several)
    for (const [k, [ox, oz]] of ([[40, 40], [40, 40]] as const).entries()) {
      await page.evaluate(([ox, oz, k]) => {
        const tf = (window as any).__tf; const p = tf.state.player.position; const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
        p.x = ox; p.z = oz; p.y = tf.game.heightAt(p.x, p.z) + 1; tf.state.player.yaw = 0;
        hr.x = ox + (k === 0 ? -3.6 : 3.6); hr.z = oz + 2.2; (hr as any).yaw = Math.PI / 2; hr.y = tf.game.heightAt(hr.x, hr.z);
      }, [ox, oz, k]);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: k === 0 ? `docs/shots/lead-horse-${name}-956x440.png` : `test-results/lead-horse-${name}-${k}.png` });
    }
    const st = await page.evaluate(() => (window as any).__tfHorseAnatomy);
    if (name === 'art') expect(st.mounted).toBeGreaterThan(0); else expect(st.mounted).toBe(0);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
