import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { dirname,resolve } from 'node:path';
import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as exp from './hero-narrative-export.mjs';
import * as skin from './hero-narrative-portable-skin.mjs';
const req=createRequire(new URL('../../client/package.json',import.meta.url));
const T=await import(pathToFileURL(resolve(dirname(req.resolve('three')),'three.module.js')).href);
const { GLTFLoader }=await import(pathToFileURL(req.resolve('three/addons/loaders/GLTFLoader.js')).href);
if(T.REVISION!=='187')throw Error('expected r187');
async function auditLoader(T,GLTFLoader,input,b,c,s,e,exp,skin){
 const clips={...b.HERO_NARRATIVE_CLIPS,...s.HERO_SOCIAL_CLIPS,...e.HERO_EFFORT_CLIPS,resolve_reduced:b.HERO_NARRATIVE_CLIPS.resolve,greeting_reduced:s.HERO_SOCIAL_CLIPS.greeting};
 const sample=(n,t)=>n.endsWith("_reduced")?e.sampleReducedPose(n.slice(0,-8),t):Object.hasOwn(b.HERO_NARRATIVE_CLIPS,n)?c.sampleMovingPose(n,t):Object.hasOwn(s.HERO_SOCIAL_CLIPS,n)?s.sampleSocialPose(n,t):e.sampleEffortPose(n,t);
 const {doc}=exp.appendNarrativeAnimations(input,clips,sample,60);
 const result=await new GLTFLoader().parseAsync(JSON.stringify(doc),"");
 const nodes=await Promise.all(doc.skins[0].joints.map(i=>result.parser.getDependency("node",i))),names=doc.skins[0].joints.map(i=>doc.nodes[i].name);
 const meshes=[];result.scene.traverse(x=>{if(x.isSkinnedMesh)meshes.push(x)});
 const ref=skin.preparePortableSkin(input);if(meshes.length!==4||nodes.length!==44||result.animations.length!==15)throw Error("unexpected imported layout");
 for(let j=0;j<meshes.length;j++){if(meshes[j].geometry.attributes.position.count!==ref.primitives[j].positions.length/3||meshes[j].skeleton.bones.length!==44)throw Error("skin layout");}
 const mixer=new T.AnimationMixer(result.scene),tmp=new T.Vector3(),I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
 let frames=0,rotationChecks=0,vertexChecks=0,resetChecks=0,maxAngleErrorDeg=0,maxSkinErrorM=0;const rows=[];
 for(const a of result.animations.filter(x=>x.name.startsWith("Narrative_"))){
  mixer.stopAllAction();const name=a.name.slice(10),action=mixer.clipAction(a).setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();let max=0;
  for(let k=0;k<=120;k++){const t=a.duration*k/120;mixer.setTime(t);result.scene.updateMatrixWorld(true);const expected=sample(name,Math.min(t,clips[name].duration)),actual={};
   for(let i=0;i<nodes.length;i++){const n=names[i],q=nodes[i].quaternion.toArray(),err=4*Math.asin(Math.min(1,dist(q,expected[n]??I)/2))*180/Math.PI;if(err>.1)throw Error("import rotation "+n+" "+err);rotationChecks++;max=Math.max(max,err);actual[n]=q;}
   if(k%30===0){const target=ref.skinPose(actual);for(let j=0;j<meshes.length;j++){const m=meshes[j];m.skeleton.update();const pos=m.geometry.attributes.position;for(let v=0;v<pos.count;v++){tmp.fromBufferAttribute(pos,v);m.applyBoneTransform(v,tmp);const i=3*v,err=Math.hypot(tmp.x-target[j][i],tmp.y-target[j][i+1],tmp.z-target[j][i+2]);if(!Number.isFinite(err)||err>2e-6)throw Error("import skin "+err);maxSkinErrorM=Math.max(maxSkinErrorM,err);vertexChecks++;}}}
   frames++;
  }
  mixer.stopAllAction();for(const n of nodes){if(dist(n.quaternion.toArray(),I)>1e-7)throw Error("reset");resetChecks++;}mixer.uncacheClip(a);maxAngleErrorDeg=Math.max(maxAngleErrorDeg,max);rows.push({name,tracks:a.tracks.length,maxAngleErrorDeg:max});
 }
 return {revision:T.REVISION,meshCount:meshes.length,bones:nodes.length,animationCount:result.animations.length,renamedJointCount:nodes.filter((n,i)=>n.name!==names[i]).length,renamedExamples:nodes.map((n,i)=>({source:names[i],imported:n.name})).filter(x=>x.source!==x.imported).slice(0,6),frames,rotationChecks,vertexChecks,resetChecks,maxAngleErrorDeg,maxSkinErrorM,rows};
}
// Only embedded binary transfers are adapted. The actual GLTFLoader parser is unchanged.
const original=T.FileLoader.prototype.load;let transfers=0;
T.FileLoader.prototype.load=function(url,onLoad){
 const m=/^data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)$/.exec(url);
 if(!m)throw Error("only embedded binary allowed");
 const bytes=Uint8Array.from(Buffer.from(m[1],'base64'));
 transfers++;this.manager.itemStart(url);
 Promise.resolve().then(()=>{onLoad(bytes.buffer);this.manager.itemEnd(url);});
};
try{
 const result=await auditLoader(T,GLTFLoader,JSON.parse(readFileSync(process.argv[2],'utf8')),b,c,s,e,exp,skin);
 console.log(JSON.stringify({...result,transfers},null,2));
}finally{T.FileLoader.prototype.load=original;}
