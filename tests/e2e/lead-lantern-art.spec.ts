import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ART-INT-3: the lake lantern stands at its site, cold; after the world flag it lights. On (default) and off (?lanterns=0). */
for (const [name, q] of [['on', ''], ['off', '?lanterns=0']] as const) {
  test(`lantern art ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
    await page.waitForTimeout(1500);
    const at = async (flag: boolean) => {
      await page.evaluate((flag) => {
        const tf = (window as any).__tf; const st = tf.state;
        const site = (window as any).__tfLanternArt?.sites?.lake ?? { x: 180, z: -120 };
        const bx = site.x + 7, bz = site.z + 7;
        st.player.position.x = bx; st.player.position.z = bz; st.player.position.y = tf.game.heightAt(bx, bz);
        st.player.yaw = Math.atan2(site.x - bx, site.z - bz);
        const gy = tf.game.heightAt(site.x, site.z); tf.camAt([site.x + 3, gy + 2.2, site.z + 4], [site.x, gy + 1.2, site.z]); // real shot: __tf.camAt pins the render camera
        if (st.quests) { st.quests.flags = st.quests.flags ?? {}; if (flag) st.quests.flags['unlock:lake_lantern'] = true; else delete st.quests.flags['unlock:lake_lantern']; }
      }, flag);
      await page.waitForTimeout(9000);
    };
    await at(false);
    const cold = await page.evaluate(() => (window as any).__tfLanternArt ?? null);
    if (name === 'on') { expect(cold?.built).toBeGreaterThan(0); expect(cold?.lit).toBe(0); }
    await page.screenshot({ path: `test-results/lead-lantern-art-${name}-cold.png` });
    await at(true);
    const warm = await page.evaluate(() => (window as any).__tfLanternArt ?? null);
    if (name === 'on') expect(warm?.lit).toBeGreaterThan(0);
    await page.screenshot({ path: `test-results/lead-lantern-art-${name}-lit.png` });
    await browser.close();
  });
}

/** W2-09: actual scene-tree acceptance of approved regional art. Site teleports and
 * synthetic quest flags are fixture inputs, NOT route, quest completion or save proof.
 * Run only with the matching regional factory dispatch applied to this private build. */
test('regional lantern art: three silhouettes, glow and unload/rebuild', async ({}, testInfo) => {
  test.setTimeout(600_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const regions = ['lake', 'forest', 'meadow'] as const;
  try {
    await page.evaluate(() => {
      const tf = (window as any).__tf, st = tf.state;
      document.getElementById('tutSkip')?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      if (st.quests) {
        st.quests.flags ??= {};
        for (const region of ['lake','forest','meadow']) delete st.quests.flags['unlock:'+region+'_lantern'];
      }
    });
    expect(await page.evaluate(() => ({
      v:(window as any).__tf.state.worldV,
      map:(window as any).__tf.state.mapId,
    }))).toEqual({v:2,map:'moontrail'});
    await page.waitForFunction(() => ['lake','forest','meadow'].every(id => !!(window as any).__tfLanternArt?.sites?.[id]), undefined, {timeout:90_000});
    const sites = await page.evaluate(() => (window as any).__tfLanternArt.sites as Record<string,{x:number;z:number}>);
    for (const region of regions) {
      const site = sites[region]!;
      const name = 'art-'+region+'-lantern-shell';
      const place = async (target:{x:number;z:number}, time:number) => {
        await page.evaluate(({target,time}) => {
          const tf = (window as any).__tf, st = tf.state;
          tf.command({type:'move',x:0,z:0});
          const x=target.x+9,z=target.z+9;
          st.player.position.x=x; st.player.position.z=z;
          st.player.position.y=tf.game.heightAt(x,z);
          st.player.yaw=Math.atan2(target.x-x,target.z-z);
          st.timeOfDay=time;
          const gy=tf.game.heightAt(target.x,target.z);
          tf.camAt([target.x+3,gy+2.2,target.z+4],[target.x,gy+1.2,target.z]);
        }, {target,time});
      };
      const waitForGlow = (lit:boolean) => page.waitForFunction(({name,lit}) => {
        const shell=(window as any).__tf.scene.getObjectByName(name);
        const glass=shell?.parent?.getObjectByName('regional-lantern-glass');
        return !!glass && (lit?glass.material.emissiveIntensity>=.89:glass.material.emissiveIntensity<=.01);
      },{name,lit},{timeout:90_000});
      const snapshot = () => page.evaluate(({name,site}) => {
        const tf=(window as any).__tf;
        const shell=tf.scene.getObjectByName(name);
        const root=shell?.parent;
        if(!root) return null;
        let meshes=0, triangles=0, finite=true, lights=0, slots=0;
        root.traverseVisible((obj:any) => {
          if(obj.isPointLight) lights++;
          if(!obj.isMesh) return;
          meshes++;
          slots+=Array.isArray(obj.material)?obj.material.length:1;
          const g=obj.geometry, p=g.attributes.position;
          triangles+=(g.index?.count??p.count)/3*(obj.isInstancedMesh?obj.count:1);
          finite=finite && Array.from(p.array as Float32Array).every(Number.isFinite);
        });
        const glass=root.getObjectByName('regional-lantern-glass');
        return { meshes,triangles,finite,lights,slots,shellTriangles:shell.userData.artTriangles,
          glow:glass.material.emissiveIntensity, tier:tf.state.quality, clock:tf.state.timeOfDay,
          groundError:Math.abs(root.position.y-tf.game.heightAt(site.x,site.z)),
          siteError:Math.hypot(root.position.x-site.x,root.position.z-site.z),
          global:tf.stats() };
      },{name,site});
      await place(site,.5);
      await waitForGlow(false);
      const cold=await snapshot();
      expect(cold).not.toBeNull();
      expect(cold!.meshes).toBe(3);
      expect(cold!.slots).toBe(3);
      expect(cold!.triangles).toBeGreaterThan(0);
      expect(cold!.triangles).toBeLessThanOrEqual(2000);
      expect(cold!.triangles).toBe(cold!.shellTriangles);
      expect(cold!.finite).toBe(true);
      expect(cold!.lights).toBe(0);
      expect(cold!.groundError).toBeLessThan(.02);
      expect(cold!.siteError).toBeLessThan(.02);
      expect(cold!.clock).toBeGreaterThan(.4);
      expect(cold!.clock).toBeLessThan(.6);
      await page.screenshot({path:testInfo.outputPath(region+'-day-cold.png')});
      await place(site,.04);
      await waitForGlow(false);
      await page.screenshot({path:testInfo.outputPath(region+'-night-cold.png')});
      await page.evaluate(region => {
        const tf=(window as any).__tf;
        tf.state.quests.flags['unlock:'+region+'_lantern']=true;
      },region);
      await waitForGlow(true);
      const warm=await snapshot();
      expect(warm!.clock).toBeLessThan(.23);
      expect(warm!.meshes).toBe(3);
      expect(warm!.triangles).toBe(cold!.triangles);
      expect(warm!.glow).toBeGreaterThanOrEqual(.89);
      expect(warm!.tier).toBe('low');
      expect(await page.evaluate(() => (window as any).__tf.scene.children.filter((o:any)=>o.userData?.leadLantern).length)).toBe(0);
      await page.screenshot({path:testInfo.outputPath(region+'-night-lit.png')});
      // Observe actual Three.js disposal events, not a synthetic count.
      await page.evaluate(name => {
        const w=window as any, root=w.__tf.scene.getObjectByName(name).parent;
        w.__w209Dispose={geo:0,mat:0};
        root.traverseVisible((o:any)=>{
          if(!o.isMesh)return;
          o.geometry.addEventListener('dispose',()=>w.__w209Dispose.geo++);
          o.material.addEventListener('dispose',()=>w.__w209Dispose.mat++);
        });
      },name);
      const far=Object.values(sites).sort((a,b)=>Math.hypot(b.x-site.x,b.z-site.z)-Math.hypot(a.x-site.x,a.z-site.z))[0]!;
      expect(Math.hypot(far.x-site.x,far.z-site.z)).toBeGreaterThan(370);
      await place(far,.04);
      await page.waitForFunction(name=>!(window as any).__tf.scene.getObjectByName(name),name,{timeout:90_000});
      expect(await page.evaluate(()=> (window as any).__w209Dispose)).toEqual({geo:3,mat:3});
      await place(site,.04);
      await waitForGlow(true);
      const rebuilt=await snapshot();
      expect(rebuilt!.triangles).toBe(cold!.triangles);
      expect(rebuilt!.glow).toBeGreaterThanOrEqual(.89);
      await testInfo.attach(region+'-receipt',{body:JSON.stringify({site,cold,warm,rebuilt},null,2),contentType:'application/json'});
    }
  } finally { await browser.close(); }
});
