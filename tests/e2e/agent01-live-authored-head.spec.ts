import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// Requires non-LITE WebGL. Failure to mount is not a visual pass.
const compatible = { gender: 'male', hairStyle: 'short', beard: 'none', skin: 1, top: 'long', bottom: 'jeans', shoes: 'boots' };
for (const [mode, query, enabled] of [
  ['baseline', '?jac=0', false],
  ['authored', '?jac=0&herohead=authored', true],
  ['disabled', '?jac=0&herohead=authored&heroart=0', false],
] as const) {
  test('Agent01 actual live head: ' + mode, async () => {
    test.setTimeout(240_000);
    const {browser, page} = await launch({width: 956, height: 440}, query);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.evaluate(look => {
        const tf = (window as any).__tf;
        document.getElementById('tutSkip')?.click();
        setInterval(() => {tf.state.quests.scenes.length = 0;}, 100);
        tf.state.quality = 'high';
        tf.state.batterySaver = false;
        tf.state.heroLook = {...tf.state.heroLook, ...look};
        const p = tf.state.player.position;
        p.x = 40; p.z = 40; p.y = tf.game.heightAt(40,40)+1;
        tf.state.player.yaw = 0;
        for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
      }, compatible);
      const count = () => page.evaluate(() => {
        const tf = (window as any).__tf;
        return tf.rigInfo().hero.names.filter((n: string) => n === 'art-authored-hero-head').length;
      });
      await expect.poll(count, {timeout: 30000, message: 'Exact authored root on actual hero; LITE/software is not a pass'}).toBe(enabled ? 1 : 0);
      // Allow the ordinary live art mount to settle before the baseline capture.
      await page.waitForTimeout(1800);
      expect(await count()).toBe(enabled ? 1 : 0);
      for (const [view, dx, dz] of [['front',0,1.05],['side',1.05,0],['rear',0,-1.05]] as const) {
        await page.evaluate(([dx,dz]) => {
          const tf=(window as any).__tf; const p=tf.state.player.position;
          tf.camAt([p.x+dx,p.y+.62,p.z+dz],[p.x,p.y+.58,p.z]);
        }, [dx,dz]);
        await page.waitForTimeout(700);
        await page.screenshot({path: 'test-results/agent01-live-head-'+mode+'-'+view+'.png'});
      }
      if (enabled) {
        for (const unsupported of [{gender:'female',hairStyle:'long',beard:'none'}, {gender:'male',hairStyle:'short',beard:'full'}, {gender:'male',hairStyle:'bun',beard:'none'}]) {
          await page.evaluate(look => {const tf=(window as any).__tf; tf.state.heroLook={...tf.state.heroLook,...look};}, unsupported);
          await expect.poll(count,{timeout:30000}).toBe(0);
          await page.evaluate(look => {const tf=(window as any).__tf; tf.state.heroLook={...tf.state.heroLook,...look};}, compatible);
          await expect.poll(count,{timeout:30000}).toBe(1);
        }
        await page.evaluate(() => {(window as any).__tf.state.quality='low';});
        await expect.poll(count,{timeout:30000}).toBe(0);
        await page.evaluate(() => {(window as any).__tf.state.quality='high';});
        await expect.poll(count,{timeout:30000}).toBe(1);
        const st=await page.evaluate(() => (window as any).__tfHeroArt);
        expect(st.authoredError).toBe('');
      }
      expect(errors).toEqual([]);
    } finally { await browser.close(); }
  });
}
