import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {stripTypeScriptTypes} from 'node:module';
import {Dr as Vector3, lr as Texture} from './three.core-C8FRcZiR.js';
import {C as girl,b as toddler} from './fauna-chCLPi7Y.js';
import {t as adult} from './hero-adult-BPPk0xlL.js';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {updateFamilyCameraFade,clearActorCameraFade} from './companion-camera-fade.ts';
const map=JSON.parse(fs.readFileSync('main-BdKA8032.js.map','utf8'));
const src=s=>map.sourcesContent[map.sources.findIndex(x=>x.endsWith(s))];
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const rig=src('/camera/rig.ts'),main=src('/src/main.ts');
assert.equal(blob(rig),'40f652084cdfecc320ab9bfc0269602326b59fbb');assert.equal(blob(main),'c057a2b56f237e48fb114130b0d91d352fb3ad34');
const oldRig=rig.slice(rig.indexOf('export function setBodyOpacity')).trim().replace('export function','function');
const oldMain=main.slice(main.indexOf('function fadeIfOccluding('),main.indexOf('/**\n * Fit the game')).trim();
const before=`      m.userData.fadeClone = true;\n    }\n    mat.transparent = opacity < 0.99;\n    mat.opacity = opacity;\n    mat.depthWrite = opacity > 0.9;`;
const after=`      m.userData.fadeClone = true;\n      m.userData.fadeBase = { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite };\n    }\n    const base = m.userData.fadeBase;\n    mat.transparent = base.transparent || opacity < 0.99;\n    mat.opacity = base.opacity * opacity;\n    mat.depthWrite = base.depthWrite && opacity > 0.9;`;
assert.equal(oldRig.split(before).length,2);const reviewRig=oldRig.replace(before,after);assert.equal(reviewRig.replace(after,before),oldRig);
const reviewMain=oldMain.slice(0,oldMain.indexOf('  root.traverse('))+'  setBodyOpacity(root, opacity);\n}';
const api=(r,m)=>new Function('THREE',stripTypeScriptTypes(r+'\n'+m)+'\nreturn {setBodyOpacity,fadeIfOccluding};')({Vector3});
const base=api(oldRig,oldMain),review=api(reviewRig,reviewMain);
const tex=()=>({face:new Texture(),shirt:new Texture(),jeans:new Texture(),cast:new Texture(),pants:new Texture()});
const materialState=m=>[m.transparent,m.opacity,m.depthWrite,m.alphaTest];
function snapshot(root){const rows=[];root.traverse(o=>{if(o.isMesh){const list=Array.isArray(o.material)?o.material:[o.material];for(let i=0;i<list.length;i++)rows.push({mesh:o,index:i,material:list[i],state:materialState(list[i])})}});return rows}
const actual=x=>Array.isArray(x.mesh.material)?x.mesh.material[x.index]:x.mesh.material;
const result=rows=>({total:rows.length,transparent:rows.filter(x=>x.state[0]).length,stateMismatch:rows.filter(x=>JSON.stringify(materialState(actual(x)))!==JSON.stringify(x.state)).length,identityMismatch:rows.filter(x=>actual(x)!==x.material).length});
const cam=new Vector3(0,1,0), dir=new Vector3(0,0,1);
const rows=[];
for(const mode of ['original','w2-08-review','w2-01-module']){
 for(const [outfit,look] of [['stubble',{beard:'stubble'}],['female',{gender:'female',hairStyle:'long'}],['default',{}]]){
  const H=adult({...defaultLook(),...look}),A=toddler(tex()),J=girl(tex()); const roots=[H.root,A.root,J.root];
  H.root.position.set(0,0,5); A.root.position.set(0,0,2); J.root.position.set(.3,0,3);
  const original=roots.map(snapshot);
  // Actual frame ordering in main: companion fade first, aim pass only when active.
  function frame(aim){
   if(mode==='w2-01-module'){updateFamilyCameraFade(...roots,cam,aim?dir:null);return;}
   const x=mode==='original'?base:review;
   x.fadeIfOccluding(A.root,cam,H.root.position);x.fadeIfOccluding(J.root,cam,H.root.position);
   if(aim)for(const [r,otherwise] of [[H.root,.45],[A.root,1],[J.root,1]]){
    const dx=r.position.x-cam.x,dy=r.position.y+1-cam.y,dz=r.position.z-cam.z;
    const along=dx*dir.x+dy*dir.y+dz*dir.z,lat=Math.hypot(dx-dir.x*along,dy-dir.y*along,dz-dir.z*along);
    x.setBodyOpacity(r,along>0&&along<25&&lat<1.1?.1:otherwise);
   }
  }
  frame(true);const aiming=original.map(result);
  assert.ok(aiming[0].stateMismatch>0);
  for(let n=0;n<60;n++)frame(true);
  A.root.position.x=4; J.root.position.x=-4;
  for(let n=0;n<60;n++)frame(false);
  const clear=original.map(result);
  if(mode==='w2-01-module')assert.ok(clear.every(r=>r.stateMismatch===0&&r.identityMismatch===0),JSON.stringify(clear));
  else assert.ok(clear[0].stateMismatch>0,'hero should expose old aim-exit defect');
  rows.push({mode,outfit,aiming,afterAimExit:clear});
  roots.forEach(clearActorCameraFade);
 }
}
console.log(JSON.stringify({rows},null,2));
