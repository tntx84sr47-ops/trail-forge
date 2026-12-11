import fs from 'node:fs';
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import {Q as Group,c as Box3,Dr as Vector3} from './three.core-C8FRcZiR.js';
import {t as GLTFLoader} from './GLTFLoader-CUOcpiaP.js';
class LocalLoader extends GLTFLoader {async loadAsync(file){const b=fs.readFileSync(file);return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}}
function factory(src){const js=stripTypeScriptTypes(src).replace(/^import .*;\r?$/gm,'').replace('export async function','async function');return new Function('THREE','GLTFLoader',js+'\nreturn createHeroFromGlb;')({Group,Box3,Vector3},LocalLoader);}
const [prepared,out]=process.argv.slice(2);assert(prepared&&out);
const f0=factory(fs.readFileSync('glb-hero.ts','utf8')),f1=factory(fs.readFileSync('glb-hero-candidate.ts','utf8'));
function snapshot(r){r.root.updateMatrixWorld(true);const meshes=[];const p=new Vector3();r.root.traverse(m=>{if(!m.isSkinnedMesh)return;for(let o=m;o;o=o.parent)if(!o.visible)return;m.skeleton.update();const positions=[];for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,p);p.applyMatrix4(m.matrixWorld);assert(p.toArray().every(Number.isFinite));positions.push(...p.toArray());}meshes.push({name:m.name,material:m.material.name,color:m.material.color.getHexString(),positions,indices:Array.from(m.geometry.index.array)});});return meshes;}
const f2=factory(fs.readFileSync('glb-hero-arm-basis.ts','utf8'));
const rigs=[await f1(prepared+'/Adventurer-meter-review.glb'),await f2(prepared+'/Adventurer-meter-review.glb')];
const fd=fs.openSync(out,'w');const stats=[];let n=0;
for(const anim of ['idle','walk','run','axe']){
 for(const rig of rigs)rig.setAnim(anim);
 for(let i=0;i<24;i++){
  for(const rig of rigs)for(let j=0;j<5;j++)rig.update(1/60);
  const frames=rigs.map(snapshot);assert(frames.every(m=>m.length===16));fs.writeSync(fd,JSON.stringify({anim,index:n++,frames})+'\n');
 }
 stats.push({anim,frames:24,updatesPerRig:120});
}
fs.closeSync(fd);console.log(JSON.stringify({frames:n,variants:2,stats,source:'existing actual loader, synthetic scripted animation selection'},null,2));
