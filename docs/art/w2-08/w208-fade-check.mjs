import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {stripTypeScriptTypes} from 'node:module';
import {Dr as Vector3, lr as Texture} from './three.core-C8FRcZiR.js';
import {C as girl,b as toddler} from './fauna-CGKX7f5q.js';
import {t as adult} from './hero-adult-BPPk0xlL.js';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
const map=JSON.parse(fs.readFileSync('main-CRhAJPx4.js.map','utf8'));
const src=(suffix)=>map.sourcesContent[map.sources.findIndex(s=>s.endsWith(suffix))];
const rig=src('/camera/rig.ts'),main=src('/src/main.ts');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
assert.equal(blob(rig),'40f652084cdfecc320ab9bfc0269602326b59fbb');assert.equal(blob(main),'b9791c44d2f9e57f2e31181aa304796446c668a3');
const baseRig=rig.slice(rig.indexOf('export function setBodyOpacity')).trim().replace('export function','function');
const baseMain=main.slice(main.indexOf('function fadeIfOccluding('),main.indexOf('/**\n * Fit the game')).trim();
assert.ok(baseMain.endsWith('}'));
const oldSet=`    if (opacity >= 0.99 && !m.userData.fadeClone) return;
    if (!m.userData.fadeClone) {
      mat = mat.clone() as typeof mat;
      m.material = mat;
      m.userData.fadeClone = true;
    }
    mat.transparent = opacity < 0.99;
    mat.opacity = opacity;
    mat.depthWrite = opacity > 0.9;`;
const newSet=`    if (opacity >= 0.99 && !m.userData.fadeClone) return;
    if (!m.userData.fadeClone) {
      mat = mat.clone() as typeof mat;
      m.material = mat;
      m.userData.fadeClone = true;
      m.userData.fadeBase = { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite };
    }
    const base = m.userData.fadeBase;
    mat.transparent = base.transparent || opacity < 0.99;
    mat.opacity = base.opacity * opacity;
    mat.depthWrite = base.depthWrite && opacity > 0.9;`;
assert.equal(baseRig.split(oldSet).length,2);
const candRig=baseRig.replace(oldSet,newSet);assert.equal(candRig.replace(newSet,oldSet),baseRig);
const start=baseMain.indexOf('  root.traverse(');assert.ok(start>0);const candMain=baseMain.slice(0,start)+'  setBodyOpacity(root, opacity);\n}';
const run=(r,m)=>new Function('THREE',stripTypeScriptTypes(r+'\n'+m)+'\nreturn {setBodyOpacity,fadeIfOccluding};')({Vector3});
const tex=()=>({face:new Texture(),shirt:new Texture(),jeans:new Texture(),cast:new Texture(),pants:new Texture()});
const record=m=>[m.transparent,m.opacity,m.depthWrite];const rows=[];
for(const [mode,r,m] of [['baseline',baseRig,baseMain],['candidate',candRig,candMain]]){
 const api=run(r,m);
 for(const [name,make] of [['girl',()=>girl(tex())],['toddler',()=>toddler(tex())],['adult-stubble',()=>adult({...defaultLook(),beard:'stubble'})]]){
  for(const path of ['occlusion','aim']){
   const rig=make(), root=rig.root, meshes=[];root.traverse(o=>{if(o.isMesh&&!Array.isArray(o.material)&&o.material.transparent)meshes.push(o)});assert.ok(meshes.length>0,name);
   const before=meshes.map(o=>record(o.material));root.position.set(0,0,0);
   const fade=()=>path==='occlusion'?api.fadeIfOccluding(root,new Vector3(0,0,-3),new Vector3(0,0,3)):api.setBodyOpacity(root,.1);
   const restore=()=>path==='occlusion'?api.fadeIfOccluding(root,new Vector3(3,0,-3),new Vector3(3,0,3)):api.setBodyOpacity(root,1);
   fade();const during=meshes.map(o=>record(o.material));restore();const after=meshes.map(o=>record(o.material));
   const ok=JSON.stringify(before)===JSON.stringify(after);assert.equal(ok,mode==='candidate',JSON.stringify({mode,name,path,before,after}));
   if(mode==='candidate')for(let i=0;i<before.length;i++){assert.ok(Math.abs(during[i][1]-before[i][1]*(path==='occlusion'?.28:.1))<1e-12);assert.equal(during[i][0],true);assert.equal(during[i][2],false)}
   rows.push({mode,name,path,meshCount:meshes.length,before,during,after,restored:ok});
  }
 }
}
console.log(JSON.stringify({rows},null,2));
