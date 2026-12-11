import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// The shared launch helper uses SwiftShader. ?gpu=1 forces the high-detail
// code path, NOT hardware GPU/Metal evidence. Do not report FPS from this suite.
const compatible = { gender: 'male', hairStyle: 'short', beard: 'none', skin: 1, top: 'long', bottom: 'jeans', shoes: 'boots', height: .5, build: .5 };
const variants = [
  ['baseline', '', 0, 0],
  ['head-only', '&herohead=authored', 1, 0],
  ['outfit-only', '&herooutfit=tailored', 0, 1],
  ['combined', '&herohead=authored&herooutfit=tailored', 1, 1],
  ['disabled', '&herohead=authored&herooutfit=tailored&heroart=0', 0, 0],
] as const;
for (const [mode, query, head, outfit] of variants) {
  test('Agent01 actual live hero: ' + mode, async () => {
    test.setTimeout(300_000);
    const {browser, page} = await launch({width: 956, height: 440}, '?jac=0&gpu=1'+query);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.evaluate(look => {
        const tf = (window as any).__tf;
        document.getElementById('tutSkip')?.click();
        tf.command({type:'setQuality',q:'high'});
        tf.state.batterySaver = false;
        tf.state.heroLook = {...tf.state.heroLook, ...look};
        tf.state.cameraMode = 'third';
        const p = tf.state.player.position;
        p.x = 40; p.z = 40; p.y = tf.game.heightAt(40,40)+1;
        tf.state.player.yaw = 0;
        for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
        setInterval(() => {
          tf.state.quests.scenes.length = 0;
          tf.state.timeOfDay = .5;
          tf.state.weather = 'clear';
        }, 100);
      }, compatible);
      const count = () => page.evaluate(() => {
        const tf = (window as any).__tf;
        const names: string[] = tf.rigInfo().hero.names;
        return [names.filter(n=>n==='art-authored-hero-head').length,
                names.filter(n=>n==='hero-connected-outfit-pilot').length];
      });
      const expectCounts = (h:number,o:number) => expect.poll(count,{timeout:45000}).toEqual([h,o]);
      await expectCounts(head,outfit);
      // Negative cases also wait for a real high-tier body, not an unmounted rig.
      if (mode !== 'disabled') {
        await expect.poll(() => page.evaluate(() => (window as any).__tfHeroArt.mounted),{timeout:45000}).toBeGreaterThan(0);
      }
      await page.waitForTimeout(1800);
      await expectCounts(head,outfit);
      for (const [view,dx,dz,h,dist] of [
        ['face-front',0,1,.58,1.05],['face-side',1,0,.58,1.05],
        ['full-front',0,1,-.12,3.1],['full-side',1,0,-.12,3.1],['full-rear',0,-1,-.12,3.1],
      ] as const) {
        await page.evaluate(([dx,dz,h,dist])=>{
          const tf=(window as any).__tf; const p=tf.state.player.position;
          tf.camAt([p.x+dx*dist,p.y+h+.04,p.z+dz*dist],[p.x,p.y+h,p.z]);
        },[dx,dz,h,dist]);
        await page.waitForTimeout(600);
        await page.screenshot({path:'test-results/agent01-live-'+mode+'-'+view+'.png'});
      }
      if (mode==='combined') {
        await page.evaluate(()=>{const tf=(window as any).__tf; tf.camAt(null); tf.command({type:'move',x:1,z:0});});
        await page.waitForTimeout(1300);
        await page.screenshot({path:'test-results/agent01-live-combined-walk.png'});
        await page.evaluate(()=>{(window as any).__tf.command({type:'move',x:0,z:0});});
        for (const [look,h,o] of [
          [{hairStyle:'bun'},0,1],
          [{beard:'full'},0,1],
          [{top:'tee'},1,0],
          [{build:1},1,0],
          [{gender:'female',hairStyle:'long'},0,0],
        ] as const) {
          await page.evaluate(look=>{const tf=(window as any).__tf; tf.state.heroLook={...tf.state.heroLook,...look};},look);
          await expectCounts(h,o);
          await page.evaluate(look=>{const tf=(window as any).__tf; tf.state.heroLook={...tf.state.heroLook,...look};},compatible);
          await expectCounts(1,1);
        }
        await page.evaluate(()=>{(window as any).__tf.command({type:'setQuality',q:'low'});});
        await expectCounts(0,0);
        await page.evaluate(()=>{(window as any).__tf.command({type:'setQuality',q:'high'});});
        await expectCounts(1,1);
        const st=await page.evaluate(()=> (window as any).__tfHeroArt);
        expect(st.authoredError).toBe('');
        expect(st.tailoredError).toBe('');
      }
      expect(errors).toEqual([]);
    } finally { await browser.close(); }
  });
}
