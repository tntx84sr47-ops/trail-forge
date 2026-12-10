// QA-D D22: pinned adaptive hero LOD stress and candidate tuning; no device evidence.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="f432737b45f2be5e964b8523f0e72386e366b801";
const src=execFileSync("git",["show",pin+":client/src/render/gfx/hero-detail-policy.mjs"],{encoding:"utf8"});
const original=new Function(src.replaceAll("export ","")+"\nreturn selectHeroDetail")();
const cap=p=>p==="phone"?1:2;
const wrap=limit=>(l,h,dt,ms,p,s)=>{s.penalty=Math.min(cap(p),Math.max(0,s.penalty));return original(l,h,dt,Number.isFinite(ms)&&ms>0?Math.min(ms,limit):ms,p,s)};
const scenarios=[["normal",[16]],["sustained250",[250]],["sustained500",[500]],["alternating250/16",[250,16]],["alternating500/16",[500,16]],["slow35",[35]],["sparse hitch",[500,...Array(119).fill(16)]],["warm sparse hitch",[...Array(60).fill(16),500,...Array(59).fill(16)]]];
const rows=[];
for(const p of ["phone","desktop"])for(const [name,seq] of scenarios){
 function run(fn){let s={average:0,bad:0,good:0,penalty:0},l=cap(p),min=l;for(let i=0;i<240;i++){let ms=seq[i%seq.length];l=fn(l,500,Math.min(.1,ms/1000),ms,p,s);min=Math.min(min,l)}let end=l;for(let i=0;i<1200;i++)l=fn(l,500,1/60,10,p,s);return [end,min,l]}
 const row={p,name,old:run(original),c249:run(wrap(249)),c80:run(wrap(80)),c60:run(wrap(60))};rows.push(row);
 for(const v of [row.old,row.c249,row.c80,row.c60])assert.equal(v[2],cap(p));
 const overload=name.startsWith("sustained")||name.startsWith("alternating")||name==="slow35";
 assert.equal(row.old[0],name==="slow35"?0:cap(p));
 assert.equal(row.c249[0],overload?0:name==="sparse hitch"?cap(p)-1:cap(p));
 for(const v of [row.c80,row.c60])assert.equal(v[0],overload?0:cap(p));
}
console.log(JSON.stringify({pin,rows,calls:92160,scope:"synthetic control only; cap values not approved"},null,2));
