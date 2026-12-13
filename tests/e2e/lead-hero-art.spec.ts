import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's full-body hero pilot on the live hero for the long-sleeve + jeans + boots look; ?heroart=0 keeps the old body. */
for (const [name, q] of [['art', '?jac=0&castlook=0'], ['legacy', '?jac=0&heroart=0']] as const) {
  test(`hero body ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => {
      const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
      tf.state.heroLook = { ...tf.state.heroLook, top: 'long', bottom: 'jeans', shoes: 'boots', topColor: '#c4553a' };
    });
    await page.waitForTimeout(3000);
    // open ground, the horse and Adam out of the picture, the hero walks: three frames of the walk
    await page.evaluate(() => {
      const tf = (window as any).__tf; const p = tf.state.player.position;
      p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
      for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
      (window as any).__walk = setInterval(() => tf.command({ type: 'move', x: 1, z: 0.0 }), 50);
    });
    for (let k = 0; k < 3; k++) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: k === 1 ? `docs/shots/lead-hero-${name}-956x440.png` : `test-results/lead-hero-${name}-${k}.png` });
    }
    const st = await page.evaluate(() => (window as any).__tfHeroArt);
    console.log(name, JSON.stringify(st));
    if (name === 'art') { expect(st.mounted).toBeGreaterThan(0); expect(st.bagSwing).toBeGreaterThan(0); /* the bag socket moved while the hero walked */ } else expect(st.mounted).toBe(0);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
