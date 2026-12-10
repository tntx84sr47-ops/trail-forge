import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** L5c: the live anatomical horse sways its sculpted mane and carries the sculpted tail; ?manemotion=0 keeps the static one. */
for (const [name, q] of [['on', '?jac=0'], ['off', '?jac=0&manemotion=0']] as const) {
  test(`horse mane ${name}`, async () => {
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
    // a horse trotting in a circle beside the player: speed (position change) and turn both non-zero
    const start = Date.now();
    await page.evaluate(() => {
      const tf = (window as any).__tf; const p = tf.state.player.position; const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      p.x = 40; p.z = 40; p.y = tf.game.heightAt(p.x, p.z) + 1; tf.state.player.yaw = 0;
      let t = 0;
      (window as any).__ride = setInterval(() => {
        t += 0.05; hr.x = 40 + Math.cos(t) * 5; hr.z = 42 + Math.sin(t) * 5; hr.y = tf.game.heightAt(hr.x, hr.z); (hr as any).yaw = -t + Math.PI;
      }, 50);
    });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `docs/shots/lead-horse-mane-${name}-956x440.png` });
    await page.evaluate(() => {
      clearInterval((window as any).__ride);
      const tf = (window as any).__tf; const p = tf.state.player.position; const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      p.x = 40; p.z = 40; p.y = tf.game.heightAt(p.x, p.z) + 1; tf.state.player.yaw = 0;
      hr.x = 36.4; hr.z = 42.2; hr.y = tf.game.heightAt(hr.x, hr.z); (hr as any).yaw = Math.PI / 2;
    });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/shots/lead-horse-mane-${name}-still-956x440.png` });
    const hair = await page.evaluate(() => (window as any).__tfHorseHair);
    console.log(name, Date.now() - start, JSON.stringify(hair), JSON.stringify(await page.evaluate(() => (window as any).__tfHorseAnatomy)));
    if (name === 'on') {
      expect(hair.rigged).toBeGreaterThan(0);
      expect(hair.swaying).toBeGreaterThan(0);
      expect(hair.maxPitch).toBeGreaterThan(0.005);
      expect(hair.maxPitch).toBeLessThanOrEqual(0.0901);
    } else {
      expect(hair.rigged).toBe(0);
    }
    expect(errs).toEqual([]);
    await browser.close();
  });
}
