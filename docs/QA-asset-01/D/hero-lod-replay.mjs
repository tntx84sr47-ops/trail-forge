// QA-D independent regression witness. From repo root:
// node docs/QA-asset-01/D/hero-lod-replay.mjs
// Pinned source, read-only. Proposed wrapper is a QA experiment, not production.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="f432737b45f2be5e964b8523f0e72386e366b801";
const source=execFileSync("git",["show",pin+":client/src/render/gfx/hero-detail-policy.mjs"]);
const {selectHeroDetail:original}=await import("data:text/javascript;base64,"+source.toString("base64"));
const fresh=()=>({average:0,bad:0,good:0,penalty:0});
const cap=profile=>profile==="phone"?1:2;
// Concept: caller excludes hidden frames and resets on visibility changes, as lab does.
// Preserve all normal samples; count very slow visible intervals as capped overload.
// Defensive penalty clamp prevents negative LOD if future callers change profile without reset.
const proposed=(level,h,dt,ms,profile,state)=>{
 state.penalty=Math.max(0,Math.min(cap(profile),state.penalty));
 return original(level,h,dt,Number.isFinite(ms)&&ms>0?Math.min(ms,249):ms,profile,state);
};
function run(fn,profile,ms){
 const s=fresh();let level=cap(profile);
 for(let i=0;i<120;i++)level=fn(level,500,Math.min(.1,ms/1000),ms,profile,s);
 const low=level;
 for(let i=0;i<1200;i++)level=fn(level,500,1/60,10,profile,s);
 return {low,recovered:level};
}
const rows=[];
for(const profile of ["phone","desktop"])for(const ms of [16,35,249,250,300,1000]){
 const old=run(original,profile,ms),candidate=run(proposed,profile,ms);
 assert.equal(old.low,ms===16||ms>=250?cap(profile):0);
 assert.equal(candidate.low,ms===16?cap(profile):0);
 assert.equal(old.recovered,cap(profile));
 assert.equal(candidate.recovered,cap(profile));
 rows.push({profile,ms,old,candidate});
}
const jitter=[];
for(const [profile,start,low,high] of [["desktop",0,115,134.99],["desktop",1,90,134.99],["desktop",1,255,344.99],["desktop",2,255,344.99],["phone",0,115,134.99],["phone",1,90,134.99]]){
 const state=fresh();let level=start,changes=0;
 for(let i=0;i<7200;i++){const next=original(level,i%2?low:high,1/120,8.33,profile,state);if(next!==level)changes++;level=next}
 assert.equal(changes,0);jitter.push({profile,start,low,high,changes,level});
}
const s=fresh();let level=2;
for(let i=0;i<240;i++)level=original(level,500,1/60,35,"desktop",s);
assert.equal(s.penalty,2);
const withoutReset=original(level,500,1/60,16,"phone",{...s});
const withReset=original(level,500,1/60,16,"phone",fresh());
const defensive=proposed(level,500,1/60,16,"phone",{...s});
assert.equal(withoutReset,-1);assert.equal(withReset,1);assert.equal(defensive,0);
console.log(JSON.stringify({pin,rows,jitter,profileSwitch:{withoutReset,withReset,defensive},scope:"synthetic policy only; no browser/device FPS"},null,2));
