import { test, expect, type Page } from '@playwright/test';
import { launch, bootSettled } from './helpers/touch';

// Run only in a fresh test context, on an approved local/private build.
// The extension deliberately loses the actual renderer's WebGL context.
const mode = process.env.TF_CONTEXT_MODE;
const expectedBuild = process.env.TF_CONTEXT_BUILD;
const waitFrames = (page: Page) => page.evaluate(async () => {
  for (let i = 0; i < 8; i++) await new Promise<void>(r => requestAnimationFrame(() => r()));
});

async function snapshot(page: Page, render: boolean) {
  return page.evaluate(render => {
    const w = window as any, tf = w.__tf, p = w.__w204Context;
    const gl = p.gl as WebGL2RenderingContext;
    const info = render ? tf.sceneInfo() : tf.stats();
    const colors = new Set<string>();
    let opaque = 0;
    if (render) {
      if (gl.isContextLost()) throw Error('Cannot sample a lost context');
      if (gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) throw Error('Not the default framebuffer');
      const pixel = new Uint8Array(4);
      for (const x of [.1, .3, .5, .7, .9]) for (const y of [.1, .3, .5, .7, .9]) {
        gl.readPixels(Math.floor(x * gl.drawingBufferWidth), Math.floor(y * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        colors.add([...pixel.slice(0, 3)].join(','));
        if (pixel[3] > 0) opaque++;
      }
    }
    const s = tf.state, pos = s.player.position;
    return {
      build: tf.buildSha(), origin: performance.timeOrigin, token: p.token,
      identity: [s.seed, s.worldV, s.mapId, s.activeId, s.player.id],
      tick: s.tickNo, position: [pos.x,pos.y,pos.z], quality: s.quality,
      lost: gl.isContextLost(), events: p.events.slice(), info, memory: tf.gpuMem(),
      pixel: render ? {distinct: colors.size, opaque, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight} : null,
      inventoryObserved: JSON.stringify({inventory:s.inventory,hotbar:s.hotbar,equipment:s.equipment}),
    };
  }, render);
}

test('W2-04: three real WebGL context recoveries without a page reload', async ({}, testInfo) => {
  test.setTimeout(600_000);
  expect(['baseline','candidate']).toContain(mode);
  expect(expectedBuild, 'set TF_CONTEXT_BUILD to the exact expected build SHA, or dev for a recorded source checkout').toBeTruthy();
  const {browser,page} = await launch({width:956,height:440},'?world=2&gpu=1&mem=1');
  const errors: string[] = [], rows: unknown[] = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await bootSettled(page);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      tf.command({type:'openPanel',panel:null});
      tf.command({type:'setChildMode',on:false});
      tf.goCamp();
      tf.command({type:'setQuality',q:'high'});
    });
    await page.waitForFunction(() => {
      const w=window as any, tf=w.__tf;
      return tf.state.quality==='high' && tf.scene.children.find((o:any)=>o.name==='trees')?.userData.lod && !w.__tfTerrain?.pending && !w.__tfTerrain?.morphing;
    }, null, {timeout:120_000});
    await waitFrames(page);
    const support=await page.evaluate(() => {
      const w=window as any, canvas=document.querySelector<HTMLCanvasElement>('#game-canvas');
      const gl=canvas?.getContext('webgl2');
      if (!gl || !canvas) return {ok:false,reason:'no WebGL2 context on game canvas'};
      const ext=gl.getExtension('WEBGL_lose_context');
      if (!ext) return {ok:false,reason:'WEBGL_lose_context unavailable'};
      const p={gl,ext,token:Math.random().toString(36),events:[] as Array<{type:string;at:number;prevented:boolean}>};
      w.__w204Context=p;
      for(const type of ['webglcontextlost','webglcontextrestored']) canvas.addEventListener(type,e=>p.events.push({type:e.type,at:performance.now(),prevented:e.defaultPrevented}));
      return {ok:true};
    });
    rows.push({stage:'support',support});
    test.skip(!support.ok, support.reason ?? 'unsupported');
    const baseline=await snapshot(page,true);
    rows.push({stage:'before',sample:baseline});
    expect(baseline.build).toBe(expectedBuild);
    expect(baseline.memory.gl.textureBytes).toBeGreaterThan(0);
    expect(baseline.info.drawCalls).toBeGreaterThan(0);
    expect(baseline.pixel!.distinct).toBeGreaterThan(2);
    expect(baseline.pixel!.opaque).toBeGreaterThan(0);
    await page.screenshot({path:testInfo.outputPath('before.png')});
    for(let i=1;i<=3;i++) {
      await page.evaluate(()=>(window as any).__w204Context.ext.loseContext());
      await page.waitForFunction(i=>{const p=(window as any).__w204Context;return p.gl.isContextLost() && p.events.filter((e:any)=>e.type==='webglcontextlost').length===i;},i,{timeout:30_000});
      const lost=await snapshot(page,false);
      rows.push({stage:'lost',cycle:i,sample:lost});
      expect(lost.events.at(-1).prevented).toBe(true); // Three must allow restore; the test does not call preventDefault.
      expect(lost.lost).toBe(true);
      expect(lost.token).toBe(baseline.token);
      if(mode==='candidate') expect(lost.memory.gl).toEqual({textures:0,textureBytes:0,renderbufferBytes:0,bufferBytes:0,buffers:0});
      else expect(lost.memory.gl.textureBytes).toBeGreaterThan(0);
      await page.waitForTimeout(250);
      await page.evaluate(()=>(window as any).__w204Context.ext.restoreContext());
      await page.waitForFunction(i=>{const p=(window as any).__w204Context;return !p.gl.isContextLost() && p.events.filter((e:any)=>e.type==='webglcontextrestored').length===i;},i,{timeout:60_000});
      await waitFrames(page);
      const restored=await snapshot(page,true);
      rows.push({stage:'restored',cycle:i,sample:restored});
      expect(restored.build).toBe(baseline.build);
      expect(restored.origin).toBe(baseline.origin);
      expect(restored.token).toBe(baseline.token);
      expect(restored.identity).toEqual(baseline.identity);
      expect(restored.quality).toBe(baseline.quality);
      expect(restored.tick).toBeGreaterThanOrEqual(lost.tick);
      expect(restored.position.every(Number.isFinite)).toBe(true);
      expect(restored.info.drawCalls).toBeGreaterThan(0);
      expect(restored.pixel!.distinct).toBeGreaterThan(2);
      expect(restored.pixel!.opaque).toBeGreaterThan(0);
      expect(restored.memory.gl.textureBytes).toBeGreaterThan(0);
      expect(restored.memory.gl.bufferBytes).toBeGreaterThan(0);
      await page.screenshot({path:testInfo.outputPath(`restored-${i}.png`)});
    }
    // Existing test command path, not a claim of real touch/controller recovery.
    const motion=await page.evaluate(()=>{
      const tf=(window as any).__tf;
      const p=tf.state.player.position, start={x:p.x,z:p.z}, tick=tf.state.tickNo;
      tf.command({type:'look',yaw:tf.state.player.yaw+Math.PI,pitch:-.1});
      tf.command({type:'move',x:0,z:1,sprint:false});
      for(let i=0;i<30;i++) tf.tick(1/30);
      tf.command({type:'move',x:0,z:0});
      const end=tf.state.player.position;
      return {distance:Math.hypot(end.x-start.x,end.z-start.z),ticks:tf.state.tickNo-tick};
    });
    rows.push({stage:'motion',motion});
    expect(motion.ticks).toBeGreaterThan(0);
    expect(motion.distance).toBeGreaterThan(.2);
    expect(errors).toEqual([]);
  } finally {
    await testInfo.attach('context-recovery',{body:JSON.stringify({mode,expectedBuild,scope:'software WebGL; no physical GPU, persistence or touch verdict',rows,errors},null,2),contentType:'application/json'});
    await browser.close();
  }
});
