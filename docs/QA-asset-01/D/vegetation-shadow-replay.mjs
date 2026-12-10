// QA-D D14 source-level replay: node docs/QA-asset-01/D/vegetation-shadow-replay.mjs
// Requires pinned git commit locally; no Three or GPU.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="b89418e04a24257c0377cc19526083b3ba96f50d";
const s=execFileSync("git",["show",pin+":client/src/render/world2/sector-cull.ts"],{encoding:"utf8"});
const a=s.slice(s.indexOf("export const SHADOW_NEAR_M"),s.indexOf("// ==== LEAD end ====")).replace("export ","").replace("mesh: THREE.InstancedMesh, st: State): void","mesh,st)");
const install=new Function("cullStats",a+"\nreturn installShadowLimit")({off:false});
const fixed=new Function("cullStats",a.replace("if (mesh.userData.shNear) return;","").replace("mesh.userData.shNear = true;","")+"\nreturn installShadowLimit")({off:false});
let stale=0,candidateStale=0;
for(let i=0;i<500;i++){
 const old={nearW:i%49},next={nearW:50+i%49};
 for(const fn of [install,fixed]){
  const m={userData:{},count:100};
  fn(m,old);m.onBeforeShadow();m.onAfterShadow();
  fn(m,next);m.onBeforeShadow();
  if(m.count!==next.nearW){if(fn===install)stale++;else candidateStale++;}
  m.onAfterShadow();assert.equal(m.count,100);
 }
}
assert.equal(stale,500);assert.equal(candidateStale,0);
let keyCollisions=0;
for(let n=1;n<=28;n++){
 const cells=Array.from({length:n},(_,i)=>4*i+1);
 for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
  if(a===b)continue;
  const key=i=>cells.slice(0,i).concat(cells.slice(i)).join(",");
  if(key(a)===key(b))keyCollisions++;
 }
}
assert.equal(keyCollisions,8120);
console.log(JSON.stringify({pin,stale,candidateStale,keyCollisions,scope:"source callback and key identity, not renderer"},null,2));
