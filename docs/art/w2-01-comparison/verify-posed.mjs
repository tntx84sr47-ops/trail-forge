// Run in an extracted official b138a2c9 game/assets directory, with the
// exact compiled GLTFLoader and Three chunks next to this script.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {t as GLTFLoader} from './GLTFLoader-CUOcpiaP.js';
import {Dr as Vector3} from './three.core-C8FRcZiR.js';
const [input,output]=process.argv.slice(2);assert(input&&output);
async function load(f){const b=fs.readFileSync(f);const {scene:root}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const meshes=[],bones=new Map();root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);if(o.isBone)bones.set(o.name,{o,q:o.quaternion.clone(),p:o.position.clone()});});return {root,meshes,bones};}
function pose(a,f,unit){for(const {o,q,p} of a.bones.values()){o.quaternion.copy(q);o.position.copy(p);}const s=Math.sin(f*.43);for(const [name,rx,rz] of [['UpperArmL',s*.35,.7],['UpperArmR',-s*.35,-.7],['LowerArmL',.4,0],['LowerArmR',.55,0],['UpperLegL',s*.65,.04],['UpperLegR',-s*.65,-.04],['LowerLegL',Math.max(0,-s)*.7,0],['LowerLegR',Math.max(0,s)*.7,0],['Torso',.06,s*.04],['Head',.05,0]]){const b=a.bones.get(name);assert(b,name);b.o.rotateX(rx);b.o.rotateZ(rz);}a.bones.get('Hips').o.position.y+=Math.abs(s)*.02/unit;a.root.updateMatrixWorld(true);for(const m of a.meshes)m.skeleton.update();}
function snapshot(a){const result=[];const p=new Vector3();for(const m of a.meshes){for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,p);p.applyMatrix4(m.matrixWorld);result.push(p.x,p.y,p.z);}}return result;}
function compare(a,b){assert.equal(a.length,b.length);let max=0,nonfiniteA=0,nonfiniteB=0,finite=0;for(let i=0;i<a.length;i+=3){const av=a.slice(i,i+3),bv=b.slice(i,i+3);const fa=av.every(Number.isFinite),fb=bv.every(Number.isFinite);if(!fa)nonfiniteA++;if(!fb)nonfiniteB++;if(fa&&fb){finite++;max=Math.max(max,Math.hypot(...av.map((v,k)=>v-bv[k])));}}return {max,nonfiniteA,nonfiniteB,finite,vertices:a.length/3};}
const out=[];
for(const name of ['Adventurer','Casual']){
 const original=await load(`${input}/${name}.glb`),repaired=name==='Adventurer'?await load(`${output}/${name}-weights-review.glb`):original,normalized=await load(`${output}/${name}-meter-review.glb`);
 const sums={name,poses:25,originalBad:0,repairedBad:0,normalizedBad:0,originalFiniteDeltaMaxM:0,normalizationDeltaMaxM:0,comparedNormalizedVertices:0};
 for(let i=0;i<25;i++){
  if(i===0){for(const a of [original,repaired,normalized]){a.root.updateMatrixWorld(true);for(const m of a.meshes)m.skeleton.update();}}
  else{pose(original,i,100);if(repaired!==original)pose(repaired,i,100);pose(normalized,i,1);}
  const a=snapshot(original),b=snapshot(repaired),c=snapshot(normalized);const repair=compare(a,b),scale=compare(b,c);assert.equal(repair.nonfiniteA,name==='Adventurer'?1860:0);assert.equal(repair.nonfiniteB,0);assert.equal(scale.nonfiniteB,0);assert.equal(repair.max,0);assert(scale.max<0.00001,JSON.stringify(scale));
  sums.originalBad+=repair.nonfiniteA;sums.repairedBad+=repair.nonfiniteB;sums.normalizedBad+=scale.nonfiniteB;sums.originalFiniteDeltaMaxM=Math.max(sums.originalFiniteDeltaMaxM,repair.max);sums.normalizationDeltaMaxM=Math.max(sums.normalizationDeltaMaxM,scale.max);sums.comparedNormalizedVertices+=scale.vertices;
 }
 out.push(sums);
}
console.log(JSON.stringify(out,null,2));
