import {readFileSync} from 'node:fs';
import {finishAudit} from './ng04-house-a-finish-source.mjs';
import {doorAudit} from './ng04-house-a-entry-source.mjs';
function parse(a){const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==a.length)throw Error("bad GLB");const n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...a.subarray(20,20+n))),bin=28+n;const prims=new Map();for(const p of j.meshes[0].primitives){const arr=k=>{const ac=j.accessors[p.attributes[k]],v=j.bufferViews[ac.bufferView];if(ac.componentType!==5126||ac.type!=="VEC3")throw Error("bad attribute");return Array.from({length:ac.count*3},(_,i)=>d.getFloat32(bin+(v.byteOffset||0)+(ac.byteOffset||0)+i*4,true));};prims.set(j.materials[p.material].name,{pos:arr("POSITION"),nor:arr("NORMAL"),col:arr("COLOR_0")});}return {prims};}
function stepAudit(m){
 let previous=0,maxRise=0,maxDrop=0,missing=0,levels=new Set();
 // Sample downward on centerline, only below .4m. Flat ground at y=0 assumed.
 for(let j=0;j<=140;j++){const z=2.9-j*.0125,x=-1.05;let best=0;
 for(const p of m.prims.values())for(let i=0;i<p.pos.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=p.pos.slice(i,i+9);const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(den)<1e-12)continue;const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-8)continue;const y=a*ay+b*by+c*cy;if(y<=.4&&y>best)best=y;}
 maxRise=Math.max(maxRise,best-previous);maxDrop=Math.max(maxDrop,previous-best);if(z<1.51&&best<.30)missing++;levels.add(Math.round(best*1000)/1000);previous=best;}
 return {samples:141,maxRise,maxDrop,levels:[...levels],missingInnerFloor:missing,assumedFlatGround:true};
}
function closedPrefix(before,after){let checks=0;for(const [key,p] of before.prims){const q=after.prims.get(key);for(const k of ["pos","nor","col"]){if(!p[k].every((x,i)=>x===q[k][i]))throw Error("closed prefix "+key+" "+k);checks++;}}return checks;}
const get=n=>parse(readFileSync('docs/art/ng04-interior-preview/house_a_'+n+'.glb'));
const result=finishAudit(get('entry_open'),get('finished_open'),get('finished_closed'),doorAudit),step=stepAudit(get('finished_open')),closedChecks=closedPrefix(get('entry_closed'),get('finished_closed'));if(step.maxRise>.15||step.maxDrop>.15||step.missingInnerFloor)throw Error('step regression');console.log(JSON.stringify({result,step,closedChecks},null,2));
