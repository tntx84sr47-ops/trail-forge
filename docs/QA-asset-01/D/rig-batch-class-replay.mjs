// QA-D source-level replay: node docs/QA-asset-01/D/rig-batch-class-replay.mjs
// Requires pinned commit available locally. Does not instantiate Three or modify runtime.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const pin="5770891690a2d2edc3bebccd21eb23474b52f3d7";
const src=execFileSync("git",["show",pin+":client/src/render/world2/rig-batch.ts"],{encoding:"utf8"});
const funcs=src.slice(src.indexOf("export function batchableMaterial"),src.indexOf("const sharedMats"))
 .replace(/export /g,"").replace("m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial","m)")
 .replace("m as THREE.MeshStandardMaterial","m").replace("(s as THREE.MeshPhysicalMaterial)","s")
 .replace(/function eligible[\s\S]*?(?=\/\*\* Batch class)/,"")
 .replace("m: THREE.MeshStandardMaterial","m").replace("v: number","v").replace("): string {",") {");
const check=src.slice(src.indexOf("  private check("),src.indexOf("  private fallback("))
 .replace("private check(p: Part): void {","function check(p) {");
const f=new Function("const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);\n"+funcs+"\n"+check+"\nreturn {batchKey,batchableMaterial,check}")();
const base={isMeshStandardMaterial:true,opacity:1,visible:true,roughness:.8,metalness:0,side:0,fog:true,flatShading:false,vertexColors:false,color:{r:1,g:1,b:1}};
const values={roughness:.2,metalness:.8,side:2,flatShading:true,fog:false,map:{uuid:"new"},normalMap:{uuid:"normal"},transparent:true,vertexColors:true,color:{r:.5,g:.2,b:.1}};
const cases=[];
for(const field of Object.keys(values))for(const mode of ["mutate","replace"]){
 const mat={...base},p={mat,mesh:{geometry:{},material:mat},r:1};p.geo=p.mesh.geometry;
 const bakedKey=f.batchKey(mat),bakedVC=mat.vertexColors;
 if(mode==="mutate")mat[field]=values[field];else p.mesh.material={...mat,[field]:values[field]};
 let old=0;f.check.call({fallback:()=>old++},p);
 const m=p.mesh.material,guard=Number(!f.batchableMaterial(m)||f.batchKey(m)!==bakedKey||m.vertexColors!==bakedVC);
 cases.push({field,mode,old,guard});
}
const missed=cases.filter(x=>x.old===0&&x.guard===1);
assert.equal(cases.length,20);
assert.equal(missed.length,7);
assert.ok(missed.every(x=>x.mode==="mutate"));
assert.ok(cases.filter(x=>x.field==="color").every(x=>x.old===0&&x.guard===0));
console.log(JSON.stringify({pin,cases,missed,scope:"source dispatch; not Three/GPU test"},null,2));
