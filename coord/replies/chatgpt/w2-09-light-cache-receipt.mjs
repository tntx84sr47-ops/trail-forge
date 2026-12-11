import * as THREE from './three.module.js';
import assert from 'node:assert/strict';
const variant=process.argv[2];
const cases=['cold','hidden-parent','detached-parent','hidden-mesh','layer','material-hidden','instance-shrink','discolored','unchanged','relight','quality','day'];
const results=[];
for(const mode of cases){
 let now=0,frame;
 Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
 globalThis.requestAnimationFrame=f=>{frame=f;return 1};globalThis.window={};
 const {installLanternLights}=await import(`./${variant}-run.ts?case=${mode}`);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),group=new THREE.Group();scene.add(group);
 const mat=new THREE.MeshStandardMaterial({color:0xc8b9e0,emissive:0xe8c67d,emissiveIntensity:.9});
 const geo=new THREE.BoxGeometry(.4,.4,.4);
 const mesh=mode==='instance-shrink'?new THREE.InstancedMesh(geo,mat,1):new THREE.Mesh(geo,mat);
 mesh.position.set(3,1,0);group.add(mesh);const state={quality:'high',timeOfDay:.04};
 function step(n=1){for(let i=0;i<n;i++){now+=16;scene.updateMatrixWorld(true);frame();}}
 function pool(){return scene.children.filter(o=>o.userData.leadLantern);}
 function intensity(){return Math.max(0,...pool().map(o=>o.intensity));}
 installLanternLights(scene,camera,()=>state);step(60);assert.equal(pool().length,2);assert(intensity()>2);
 const before=intensity();
 switch(mode){
 case 'cold': case 'relight':mat.emissiveIntensity=0;break;
 case 'hidden-parent':group.visible=false;break;
 case 'detached-parent':group.removeFromParent();break;
 case 'hidden-mesh':mesh.visible=false;break;
 case 'layer':mesh.layers.set(2);break;
 case 'material-hidden':mat.visible=false;break;
 case 'instance-shrink':mesh.count=0;break;
 case 'discolored':mat.emissive.setHex(0x0000ff);break;
 case 'quality':state.quality='low';break;
 case 'day':state.timeOfDay=.5;break;
 }
 step();const next=intensity();step(45);const settled=intensity();let restored=null;
 if(mode==='relight'){mat.emissiveIntensity=.9;step(45);restored=intensity();}
 const pass=mode==='unchanged'?settled>2:mode==='quality'?pool().length===0:mode==='relight'?next<before*.95&&settled<.02&&restored>2:next<before*.95&&settled<.02;
 results.push({mode,pass,before:+before.toFixed(6),next:+next.toFixed(6),settled:+settled.toFixed(6),restored:restored===null?null:+restored.toFixed(6),pool:pool().length});
 geo.dispose();mat.dispose();
}
console.log(JSON.stringify({three:THREE.REVISION,variant,passed:results.filter(r=>r.pass).length,total:results.length,results},null,2));
if(variant==='candidate')assert(results.every(r=>r.pass));
