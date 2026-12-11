import assert from 'node:assert/strict';
import * as THREE from './three.core.js';
import {villagerFaceArt,stepVillagerFace} from './npc-face-live.ts';
import {setVillagerScene,villagerClipIn} from './npc-style.ts';
import {batchRig} from './rig-batch.ts';
const n=(id,profession,role='resident',gender='m')=>({id,profession,role,gender,anim:'idle',taskKind:null,cargo:null});
const looks=[{skin:'#dab48c',hair:'#352b20',cloth:'#807050',female:false,child:false,elder:false},{skin:'#ac8b6f',hair:'#30281e',cloth:'#586f53',female:true,child:false,elder:false},{skin:'#dfc5a5',hair:'#69513b',cloth:'#84735c',female:true,child:true,elder:false},{skin:'#c1a18c',hair:'#cccac4',cloth:'#746e5d',female:false,child:false,elder:true}];
const npcs=[n('worker-a','lumberjack'),n('worker-b','farmer','resident','f'),n('child-a','child','child','f'),n('elder-a','elder','elder')];
const mouth=o=>o.getObjectByName('npc-mouth');const head=o=>o.getObjectByName('npc-expression-head');
let modeChecks=0,states=0,frames=0,batchChecks=0,maxTalk=0;
function cleanup(o){o?.traverse(x=>{if(x.isMesh){x.geometry.dispose();for(const m of Array.isArray(x.material)?x.material:[x.material])m.dispose()}})}
for(let i=0;i<npcs.length;i++)for(const [q,animated,want] of [['',true,'mesh'],['?npcfaceanim=0',true,'mesh'],['?npcfaceanim=1',true,'group'],['?npcfaceanim=1',false,'mesh'],['?npcfaces=0&npcfaceanim=1',true,'null'],['?npcfaces=0',true,'null']]){globalThis.location={search:q};const o=villagerFaceArt(npcs[i],npcs[i].id,looks[i],animated);assert.equal(o===null?'null':o.isMesh?'mesh':o.isGroup?'group':'other',want);stepVillagerFace(o,'talk',.05);cleanup(o);modeChecks++}
globalThis.location={search:'?npcfaceanim=1'};
const roots=npcs.map((v,i)=>villagerFaceArt(v,v.id,looks[i]));
const outer=roots.map(o=>{const r=new THREE.Group(),j=new THREE.Group();r.add(j);j.add(o);j.rotation.set(.14,.27,.09);return {r,j,o,b:batchRig(r)}});
try{
for(const [talkId,task,anim,time] of [['worker-a',null,'idle',.5],['worker-b',null,'idle',.5],['child-a',null,'idle',.5],['elder-a',null,'idle',.5],[null,'trade','idle',.5],[null,null,'walk',.5],[null,null,'idle',.03],[null,null,'idle',.5]]){
 setVillagerScene(talkId,time);
 for(let k=0;k<120;k++)for(let i=0;i<npcs.length;i++){
  const v={...npcs[i],anim,taskKind:task};const clip=villagerClipIn(v);const {r,j,o,b}=outer[i];
  stepVillagerFace(o,clip,1/30);frames++;
  const m=mouth(o);const speaking=talkId===v.id&&clip==='talk';
  assert.equal(m.scale.y>1,speaking);assert.equal(head(o).rotation.x,0);assert.equal(head(o).rotation.y,0);assert.equal(j.rotation.x,.14);assert.equal(j.rotation.y,.27);assert.equal(j.rotation.z,.09);
  if(speaking)maxTalk=Math.max(maxTalk,m.scale.y);
  if(k===119){r.updateMatrixWorld(true);assert.equal(b.meshes.length,1);const sk=b.meshes[0];sk.skeleton.update();const idx=b.parts.findIndex(p=>p.mesh===m);assert(idx>=0);const actual=new THREE.Matrix4().fromArray(sk.skeleton.boneMatrices,idx*16);assert(actual.elements.every((x,i)=>Math.abs(x-m.matrixWorld.elements[i])<1e-6));batchChecks++}
 }states++;
}
for(const {o} of outer){stepVillagerFace(o,'sleep',.1);assert.equal(mouth(o).scale.y,1);assert.equal(head(o).rotation.x,0)}
console.log(JSON.stringify({revision:THREE.REVISION,modeChecks,states,actors:npcs.length,frames,batchChecks,maxTalk,exit:'PASS'}));
}finally{for(const {o,b} of outer){b.dispose();cleanup(o)}}
