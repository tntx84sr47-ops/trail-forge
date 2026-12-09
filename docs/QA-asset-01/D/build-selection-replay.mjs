// QA-D independent replay, pinned source. Node CLI, no Three/runtime changes.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="5770891690a2d2edc3bebccd21eb23474b52f3d7";
const source=execFileSync("git",["show",pin+":client/src/world/lod-band.ts"],{encoding:"utf8"});
const js=source.slice(source.indexOf("export const LOD_BAND")).replace(/export /g,"").replace("prev: number | undefined, d: number, edges: readonly number[], band = LOD_BAND): number","prev,d,edges,band=LOD_BAND)").replace(/(\[[^\]]+\])!/g,"$1").replace("bandKeep<T extends { id: string; d: number }>","bandKeep").replace("list: readonly T[],","list,").replace("shown: ReadonlySet<string>,","shown,").replace("maxD: number,","maxD,").replace("maxN: number,","maxN,").replace("): T[] {",") {");
const original=new Function(js+"\nreturn bandKeep")();
const candidate=new Function(js.replace("keep.push(c);\n      continue;","keep.push(c);\n      keep.sort((a,b)=>a.d-b.d);\n      continue;")+"\nreturn bandKeep")();
const ids=x=>x.map(y=>y.id).join(",");
const witness=[{id:"old",d:150},{id:"new1",d:10},{id:"new2",d:20}];
assert.equal(ids(original(witness,new Set(["old"]),160,2)),"new1,old");
assert.equal(ids(candidate(witness,new Set(["old"]),160,2)),"new1,new2");
const oracle=(list,shown,maxD,maxN)=>{
 const a=list.filter(x=>shown.has(x.id)&&x.d<=maxD*1.12).sort((a,b)=>a.d-b.d).slice(0,maxN);
 for(const x of list.filter(x=>!shown.has(x.id)&&x.d<maxD).sort((a,b)=>a.d-b.d)){
  if(a.length<maxN)a.push(x);
  else{const far=a.reduce((u,v)=>u.d>v.d?u:v);if(x.d<far.d*.88)a[a.indexOf(far)]=x;else break;}
 }
 return a.sort((a,b)=>a.d-b.d);
};
let rng=123456789;const rand=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
let oldDiff=0,candidateDiff=0,converged=0;
for(let i=0;i<5000;i++){
 const cap=1+Math.floor(rand()*28),list=Array.from({length:1+Math.floor(rand()*80)},(_,j)=>({id:"b"+j,d:rand()*210})),shown=new Set(list.filter(()=>rand()<.4).map(x=>x.id));
 const a=original(list,shown,160,cap),b=candidate(list,shown,160,cap),c=oracle(list,shown,160,cap);
 assert.ok(a.length<=cap&&b.length<=cap);
 if(ids(a)!==ids(c)){oldDiff++;if(ids(original(list,new Set(a.map(x=>x.id)),160,cap))===ids(b))converged++;}
 if(ids(b)!==ids(c))candidateDiff++;
}
assert.equal(oldDiff,1310);assert.equal(candidateDiff,0);assert.equal(converged,1310);
console.log(JSON.stringify({pin,cases:5000,oldDiff,candidateDiff,converged,scope:"source policy only"},null,2));
