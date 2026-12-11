// W2-09: independent browser integration gate. Run only against a private build.
// npm ci; TF_APP=http://127.0.0.1:4851/ TF_SHRINE_ASSET=... TF_SHRINE_ROOT=... node docs/art/w2-09-shrine-pilot-gate.mjs
import { chromium, webkit } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inspectShrinePassage } from './w2-09-shrine-passage.mjs';

const app = new URL(process.env.TF_APP ?? 'http://127.0.0.1:4851/');
assert(['localhost','127.0.0.1','[::1]'].includes(app.hostname), 'Local private preview only; do not run on public deployments.');
const asset = process.env.TF_SHRINE_ASSET;
const root = process.env.TF_SHRINE_ROOT;
assert(asset && asset.endsWith('.glb') && !asset.includes('?'), 'Set exact candidate GLB path suffix from the intake.');
assert(root && root !== 'g5-room:flooded_shrine' && root !== 'dungeon-art-live', 'Set the exact unique imported shrine group name.');
const backend = process.env.TF_SHRINE_BROWSER ?? 'chromium';
assert(['chromium','webkit'].includes(backend));
const software = process.env.TF_SHRINE_SWIFT === '1';
assert(!software || backend === 'chromium', 'SwiftShader only applies to Chromium.');
const viewport = {width: Number(process.env.TF_WIDTH ?? 956),height:Number(process.env.TF_HEIGHT ?? 440)};
assert(Number.isInteger(viewport.width) && viewport.width > 0 && Number.isInteger(viewport.height) && viewport.height > 0);
const out = process.env.TF_SHRINE_OUT ?? 'test-results/w2-09-shrine-gate';
await mkdir(out,{recursive:true});
const browser = await (backend === 'webkit' ? webkit : chromium).launch({
  headless: true, ...(software ? {args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist']} : {})
});
const rows = [];
const isAsset = u => new URL(u).pathname.endsWith('/'+asset.replace(/^\/+/, ''));
const timeout = 90000;

async function snapshot(page) {
  return page.evaluate(({root}) => {
    const tf=window.__tf, scene=tf.scene;
    const roots=[], legacy=[];
    const attachedVisible=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===scene)return true;}return false;};
    scene.traverse(o=>{
      if(o.name===root) roots.push(o);
      if(o.name==='g5-room:flooded_shrine') legacy.push(o);
    });
    let legacyInstances=0, candidateMeshes=0, candidateTriangles=0;
    for(const o of legacy) for(const child of o.children) if(child.isInstancedMesh) legacyInstances+=child.count;
    for(const o of roots) o.traverse(n=>{
      if(!n.isMesh || !attachedVisible(n))return;
      candidateMeshes++;
      const g=n.geometry, count=g.index?.count ?? g.attributes.position?.count ?? 0;
      candidateTriangles+=Math.floor(count/3)*(n.isInstancedMesh?n.count:1);
    });
    const info=tf.sceneInfo();
    return {build:tf.buildSha(),seed:tf.state.seed,map:tf.state.mapId,world:tf.state.worldV,quality:tf.state.quality,
      roots:roots.length, visibleRoots:roots.filter(attachedVisible).length,
      legacy:legacy.length,legacyInstances,candidateMeshes,candidateTriangles,
      calls:info.drawCalls,triangles:info.triangles,geometries:info.geometries,textures:info.textures};
  },{root});
}

async function move(page, distance) {
  return page.evaluate(distance=>{
    const tf=window.__tf,st=tf.state,dg=window.__tfB1.dg('flooded_shrine',st);
    if(!dg?.door || !dg?.boss)throw Error('No live shrine coordinates');
    const d=dg.door,b=dg.boss,dx=d.x-b.x,dz=d.z-b.z,L=Math.hypot(dx,dz);
    if(!Number.isFinite(L)||L<1)throw Error('Invalid door axis');
    const x=d.x+distance*dx/L,z=d.z+distance*dz/L,y=tf.game.heightAt(x,z);
    if(![x,y,z].every(Number.isFinite))throw Error('Non-finite terrain sample');
    Object.assign(st.player.position,{x,y,z});st.player.yaw=Math.atan2(d.x-x,d.z-z);
    tf.camAt([x,y+2.1,z],[d.x,tf.game.heightAt(d.x,d.z)+1.5,d.z]);
    return {x,z,door:{x:d.x,z:d.z},distance};
  },distance);
}

async function until(page, predicate, label) {
  const start=Date.now();
  let s;
  do {
    s=await snapshot(page);
    if(predicate(s))return s;
    await page.waitForTimeout(500);
  }while(Date.now()-start<timeout);
  throw Error(label+' timed out: '+JSON.stringify(s));
}

async function capture(page, name, s, extra={}) {
  const samples=await page.evaluate(()=>new Promise(resolve=>{
    let prev=0;const d=[];
    const frame=t=>{if(prev)d.push(t-prev);prev=t;
      if(d.length<60)requestAnimationFrame(frame);else{
        d.sort((a,b)=>a-b);resolve({count:d.length,medianMs:d[29],p95Ms:d[56],maxMs:d[59]});
      }};
    requestAnimationFrame(frame);
  }));
  await page.screenshot({path:join(out,name+'.png')});
  const row={name,...s,...extra,frameSchedule:samples,backend,software,viewport};
  rows.push(row);console.log(JSON.stringify(row));return row;
}

async function scenario({name,pilot,quality,blocked=false,baseline}) {
  const context=await browser.newContext({viewport,hasTouch:true});
  const page=await context.newPage();
  let requests=0,failed=0;
  const errors=[];
  page.on('request',r=>{if(isAsset(r.url()))requests++;});
  page.on('requestfailed',r=>{if(isAsset(r.url()))failed++;});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(blocked)await page.route(u=>isAsset(u.href),route=>route.abort('failed'));
  try{
    const u=new URL(app);u.searchParams.set('world','2');
    if(pilot)u.searchParams.set('shrinepilot','1');else u.searchParams.delete('shrinepilot');
    await page.goto(u.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.__tf?.scene&&!!window.__tfB1?.dg,{},{timeout});
    await page.evaluate(q=>{
      document.getElementById('tutSkip')?.click();
      const tf=window.__tf;const st=tf.state;
      if(st.quests?.scenes)st.quests.scenes.length=0;
      if(st.story)st.story.card=null;
      tf.command({type:'setQuality',q});
    },quality);
    // Wait for the real game startup, then pin the same actual dungeon and camera.
    await page.waitForTimeout(3000);
    const far=await move(page,46);
    const f=await until(page,s=>s.world===2&&s.quality===quality&&s.legacy===1&&s.roots===0,name+' far');
    assert.equal(requests,0,name+' unexpectedly fetched at 46 m / startup');
    if(baseline)for(const k of ['seed','map','world','build'])assert.equal(f[k],baseline[k],name+' different build/world '+k);
    const near=await move(page,14);
    const positive=pilot&&quality==='high'&&!blocked;
    if(blocked){
      await page.waitForFunction(()=>!!window.__tf?.scene,{},{timeout});
      const t=Date.now();
      while(failed===0&&Date.now()-t<timeout)await page.waitForTimeout(300);
      assert(failed>0,'Injected GLB failure was not exercised');
      await page.waitForTimeout(2500);
    }
    const n=await until(page,s=>s.quality===quality&&s.legacy===1&&
      (positive ? s.roots===1&&s.visibleRoots===1&&s.candidateMeshes>0&&s.candidateTriangles>0&&s.legacyInstances<baseline.legacyInstances
       : s.roots===0&&(!baseline||s.legacyInstances===baseline.legacyInstances)),name+' near');
    if(positive)assert(requests>0,'Candidate shown without observed GLB request');
    if(!positive&&!blocked)assert.equal(requests,0,name+' should not request GLB');
    const passage=positive ? await page.evaluate(inspectShrinePassage,{rootName:root}) : null;
    await capture(page,name+'-near',n,{position:near,requests,failed,errors:[...errors],passage});
    if(positive){
      const cycle=[];
      for(let i=0;i<3;i++){
        const p=await move(page,46);
        const off=await until(page,s=>s.roots===0&&s.legacy===1&&s.legacyInstances===baseline.legacyInstances,'release '+i);
        cycle.push(await capture(page,name+'-release-'+i,off,{position:p,requests,failed,errors:[...errors]}));
        await move(page,14);
        const on=await until(page,s=>s.roots===1&&s.visibleRoots===1&&s.legacyInstances<baseline.legacyInstances,'reentry '+i);
        assert.equal(on.candidateMeshes,n.candidateMeshes,'Candidate mesh count drift');
        assert.equal(on.candidateTriangles,n.candidateTriangles,'Candidate triangle count drift');
        await capture(page,name+'-reentry-'+i,on,{requests,failed,errors:[...errors]});
      }
      // Geometry/texture counts include the entire world; report drift, don't falsely label it a leak.
      console.log(JSON.stringify({releaseCounts:cycle.map(s=>[s.geometries,s.textures])}));
      await page.evaluate(()=>window.__tf.command({type:'setQuality',q:'low'}));
      await until(page,s=>s.quality==='low'&&s.roots===0&&s.legacyInstances===baseline.legacyInstances,'quality downgrade');
      await page.evaluate(()=>window.__tf.command({type:'setQuality',q:'high'}));
      await until(page,s=>s.quality==='high'&&s.roots===1&&s.visibleRoots===1,'quality restore');
    }
    assert(!errors.some(e=>/THREE\.WebGLProgram|shader error|GL_INVALID_OPERATION/i.test(e)),name+' renderer error: '+errors.join('\n'));
    return n;
  }finally{await context.close();}
}

try{
  const baseline=await scenario({name:'default-high',pilot:false,quality:'high'});
  await scenario({name:'pilot-low',pilot:true,quality:'low',baseline});
  await scenario({name:'pilot-high',pilot:true,quality:'high',baseline});
  await scenario({name:'pilot-failed-glb',pilot:true,quality:'high',blocked:true,baseline});
  assert(rows.some(r=>r.passage?.status==='CLEAR_SURFACES'), 'No clear candidate passage result; inspect receipt passage examples before promotion');
  console.log('PASS browser integration gate (not device/GPU/visual approval)');
}catch(e){console.error(e);process.exitCode=1;}
finally{
  await writeFile(join(out,'receipt.json'),JSON.stringify({backend,software,viewport,asset,root,rows,status:process.exitCode?'FAIL':'PASS'},null,2));
  await browser.close();
}
