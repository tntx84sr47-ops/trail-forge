import './source-hooks.mjs';
import assert from 'node:assert/strict';
const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');
const {defaultHeroLook}=await import('./shared/hero-look.ts');
const {attachHeroArt,syncHeroArt,releaseHeroArt}=await import('./client/src/actors/hero-art-live.ts');
const {setArtLite}=await import('./client/src/actors/art-lite.ts');
const {releaseActorSurfaceMaps}=await import('./client/src/render/gfx/actor-surface-material.ts');
const nodes=root=>{const a=[];root.traverse(o=>a.push(o));return new Set(a)};
const res=ns=>{let gs=new Set(),ms=new Set(),ts=new Set();for(const o of ns){if(!o.isMesh)continue;gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const k of ['map','normalMap','roughnessMap'])if(m[k]?.isTexture)ts.add(m[k]);}}return {gs,ms,ts}};
const counts=new WeakMap();const watched=new WeakSet();const watch=s=>{for(const v of s){if(watched.has(v))continue;watched.add(v);v.addEventListener('dispose',()=>counts.set(v,(counts.get(v)??0)+1));}};const delta=(a,b)=>new Set([...a].filter(o=>!b.has(o)));const same=(a,b)=>{assert.equal(a.size,b.size);for(const x of a)assert.ok(b.has(x));};
const rows=[], allMaps=new Set();let totalGeom=0,totalMat=0,totalSkeletons=0,totalRemounts=0;
globalThis.location={search:'?heroart=1'};
for(const [name,over] of [['default',{}],['long-bun',{hairStyle:'bun',top:'long',bottom:'cargo',beard:'full'}],['female-vest',{gender:'female',hairStyle:'long',top:'vest',bottom:'shorts',shoes:'sneakers'}]]){
 const look={...defaultHeroLook(),...over};setArtLite(false);const rig=createHeroAdult(look);rig.wearGear({head:'cloth_hat',chest:'hide_vest',legs:'hide_pants',hands:'leather_gloves',feet:'trail_boots',bag:'ranger_bag'});rig.holdTool('axe');rig.holdOffhand('lantern');
 const base=nodes(rig.root),baseRes=res(base),baseVis=new Map([...base].map(o=>[o,o.visible]));for(const s of Object.values(baseRes))watch(s);const initialCounts=new Map(Object.values(baseRes).flatMap(s=>[...s]).map(v=>[v,counts.get(v)??0]));
 attachHeroArt(rig,look);const metrics={name,flips:0,disposedGeometry:0,disposedMaterial:0,skeletonsDisposed:0,nearTriangles:null,midTriangles:null,maxNearObjects:0,maxMidObjects:0,sharedMapCount:0};
 let before=nodes(rig.root),newOnly=delta(before,base),newRes=res(newOnly);const maps=new Set();
 const snapshot=(lite)=>{const cur=nodes(rig.root);const added=delta(cur,base),r=res(added);for(const s of Object.values(r))watch(s);for(const t of r.ts){maps.add(t);allMaps.add(t)};let tris=0;for(const o of added)if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;const key=lite?'midTriangles':'nearTriangles';if(metrics[key]!==null)assert.equal(tris,metrics[key]);metrics[key]=tris;const nkey=lite?'maxMidObjects':'maxNearObjects';metrics[nkey]=Math.max(metrics[nkey],added.size);return {cur,added,r}};
 let snap=snapshot(false);const sec=rig.root.userData.heroArt.sec;
 for(let i=0;i<24;i++){
  const lite=i%2===0;const old=snap;let oldBones=0;for(const o of old.added)if(o.isSkinnedMesh){oldBones++;const sk=o.skeleton;sk.computeBoneTexture();watch([sk.boneTexture]);}
  const boneTextures=[...old.added].filter(o=>o.isSkinnedMesh).map(o=>o.skeleton.boneTexture);
  setArtLite(lite);rig.root.position.x+=.04;rig.setAnim('walk');rig.update(1/60);syncHeroArt(rig,1/60);assert.equal(rig.root.userData.heroArt.lite,lite);assert.equal(rig.root.userData.heroArt.sec,sec);
  snap=snapshot(lite);for(const o of old.added)assert.ok(!snap.cur.has(o));for(const o of base)assert.ok(snap.cur.has(o));
  for(const v of old.r.gs){assert.equal(counts.get(v),1);metrics.disposedGeometry++}for(const v of old.r.ms){assert.equal(counts.get(v),1);metrics.disposedMaterial++}for(const t of boneTextures){assert.equal(counts.get(t),1);metrics.skeletonsDisposed++}assert.equal(oldBones,6);
  for(const s of Object.values(baseRes))for(const v of s)assert.equal(counts.get(v)??0,initialCounts.get(v));for(const t of maps)assert.equal(counts.get(t)??0,0);
  metrics.flips++;
 }
 // First person visibility is an ancestor property. No art mesh can be visible through a hidden parent.
 rig.setVisibleBody(false);rig.update(1/60);syncHeroArt(rig,1/60);for(const o of snap.added)if(o.isMesh){let visible=true;for(let p=o;p;p=p.parent)visible&&=p.visible;assert.equal(visible,false)}rig.setVisibleBody(true);
 const final=snap;releaseHeroArt(rig);same(nodes(rig.root),base);for(const [o,v] of baseVis)assert.equal(o.visible,v);for(const v of final.r.gs){assert.equal(counts.get(v),1);metrics.disposedGeometry++}for(const v of final.r.ms){assert.equal(counts.get(v),1);metrics.disposedMaterial++}for(const t of maps)assert.equal(counts.get(t)??0,0);
 metrics.sharedMapCount=maps.size;totalGeom+=metrics.disposedGeometry;totalMat+=metrics.disposedMaterial;totalSkeletons+=metrics.skeletonsDisposed;totalRemounts+=metrics.flips;rows.push(metrics);
 rig.holdTool(null);rig.holdOffhand(null);disposeRig(rig);
}
releaseActorSurfaceMaps();for(const t of allMaps)assert.equal(counts.get(t),1);
console.log(JSON.stringify({rows,totalGeom,totalMat,totalSkeletons,totalRemounts,sharedMapsDisposedAtTeardown:allMaps.size},null,2));
