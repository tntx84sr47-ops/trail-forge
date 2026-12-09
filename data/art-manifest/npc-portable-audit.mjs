// node data/art-manifest/npc-portable-audit.mjs [--export]
// Generates all six GLTFs into npc-generated/ only when --export is supplied.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {heroGltfBuilder,weldedNormals,auditPortableGltf} from './hero-portable-export.mjs';
import {npcPortraitProfiles,decodePortrait,buildNpcPortrait} from './npc-portable-identity.mjs';
import {portraitSheet} from './npc-portable-preview.mjs';
const source=JSON.parse(readFileSync(new URL('./hero-portable-head.gltf',import.meta.url),'utf8')),baseRead=decodePortrait(source),base=baseRead(0),variants=[],metrics=[];
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dist=(a,b)=>Math.hypot(...sub(a,b)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0);
for(const profile of npcPortraitProfiles){
 const doc=buildNpcPortrait(source,profile,heroGltfBuilder,weldedNormals),a=auditPortableGltf(doc),read=decodePortrait(doc),prim=doc.meshes[0].primitives[0],p=read(prim.attributes.POSITION),ix=read(prim.indices),color=read(prim.attributes.COLOR_0),max={delta:0,neck:0,scalp:0,eye:0,blink:0};let reversed=0,degenerate=0,protectedEye=0,morphCases=0;
 assert.ok(color.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 for(let i=0;i<p.length;i+=3){const v=base.slice(i,i+3),e=dist(v,p.slice(i,i+3));max.delta=Math.max(max.delta,e);if(v[1]<=-.115)max.neck=Math.max(max.neck,e);if(v[1]>=.056)max.scalp=Math.max(max.scalp,e);if(Math.hypot(Math.abs(v[0])-.038,v[1]-.03,v[2]-.14)<=.031){max.eye=Math.max(max.eye,e);protectedEye++;}}
 const deltas=prim.targets.map(t=>read(t.POSITION)),baseDeltas=source.meshes[0].primitives[0].targets.map(t=>baseRead(t.POSITION));
 for(let i=0;i<p.length;i+=3){const v=base.slice(i,i+3);if(Math.hypot(Math.abs(v[0])-.038,v[1]-.03,v[2]-.14)>.031)continue;for(let t=0;t<2;t++)max.blink=Math.max(max.blink,dist(deltas[t].slice(i,i+3),baseDeltas[t].slice(i,i+3)));}
 // Check neutral winding and nondegeneracy. Expression combinations checked for
 // finite positions only: inherited eyelid folds need an actual visual review.
 for(let i=0;i<ix.length;i+=3){const tri=ix.slice(i,i+3),normal=v=>cross(sub(v.slice(tri[1]*3,tri[1]*3+3),v.slice(tri[0]*3,tri[0]*3+3)),sub(v.slice(tri[2]*3,tri[2]*3+3),v.slice(tri[0]*3,tri[0]*3+3))),a=normal(base),b=normal(p);if(Math.hypot(...b)<1e-10)degenerate++;if(dot(a,b)<0)reversed++;}
 for(const l of [0,.5,1])for(const r of [0,.5,1])for(const m of [0,.5,1]){assert.ok(p.every((x,i)=>Number.isFinite(x+l*deltas[0][i]+r*deltas[1][i]+m*deltas[2][i])));morphCases++;}
 assert.ok(!max.neck&&!max.scalp&&!max.eye&&!degenerate&&!reversed&&protectedEye>0&&max.blink<.0005);
 variants.push({id:profile.id,doc});metrics.push({id:profile.id,...a,max,degenerate,reversed,protectedEye,morphCases});
}
const svg=portraitSheet(source,variants,decodePortrait);
if(process.argv.includes('--export')){const dir=new URL('./npc-generated/',import.meta.url);mkdirSync(dir,{recursive:true});for(const v of variants)writeFileSync(new URL(v.id+'.gltf',dir),JSON.stringify(v.doc));writeFileSync(new URL('preview.svg',dir),svg);}
console.log(JSON.stringify(metrics,null,2));
