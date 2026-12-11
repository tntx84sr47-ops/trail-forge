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
const variants=[['geometry',f1],['basis',f2]];const result=[];
for(const [mode,fn] of variants){for(const anim of ['idle','walk','run','sprint']){const rig=await fn(prepared+'/Adventurer-meter-review.glb');rig.setAnim(anim);let downward=0,total=0,minY=1,maxY=-1;for(let i=0;i<120;i++){rig.update(1/60);rig.root.updateMatrixWorld(true);for(const side of ['L','R']){const a=rig.root.getObjectByName('UpperArm'+side),b=rig.root.getObjectByName('LowerArm'+side);const d=b.getWorldPosition(new Vector3()).sub(a.getWorldPosition(new Vector3())).normalize();assert(d.toArray().every(Number.isFinite));if(d.y<-.65)downward++;total++;minY=Math.min(minY,d.y);maxY=Math.max(maxY,d.y);}}result.push({mode,anim,downward,total,minY,maxY});}}
assert(result.filter(x=>x.mode==='basis').every(x=>x.downward===x.total));console.log(JSON.stringify(result,null,2));
