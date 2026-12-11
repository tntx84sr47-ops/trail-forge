import { createRequire } from 'node:module';
// Resolve the client-owned dependency rather than adding Three to root dependencies.
const T=createRequire(new URL('../../client/package.json',import.meta.url))('three');
if(T.REVISION!=='187')throw Error('expected locked client Three r187');
import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as exp from './hero-narrative-export.mjs';
import * as skin from './hero-narrative-portable-skin.mjs';
import {readFileSync} from 'node:fs';
function mixerAudit(T,input,b,c,s,e,exp,skin){
 const clips={...b.HERO_NARRATIVE_CLIPS,...s.HERO_SOCIAL_CLIPS,...e.HERO_EFFORT_CLIPS,resolve_reduced:b.HERO_NARRATIVE_CLIPS.resolve,greeting_reduced:s.HERO_SOCIAL_CLIPS.greeting};
 const sample=(n,t)=>n.endsWith("_reduced")?e.sampleReducedPose(n.slice(0,-8),t):Object.hasOwn(b.HERO_NARRATIVE_CLIPS,n)?c.sampleMovingPose(n,t):Object.hasOwn(s.HERO_SOCIAL_CLIPS,n)?s.sampleSocialPose(n,t):e.sampleEffortPose(n,t);
 const {doc}=exp.appendNarrativeAnimations(input,clips,sample,60),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const decode=uri=>{const z=uri.split(",")[1],o=new Uint8Array(z.length*3/4-(z.endsWith("==")?2:z.endsWith("=")?1:0));let j=0;for(let i=0;i<z.length;i+=4){const n=(abc.indexOf(z[i])<<18)|(abc.indexOf(z[i+1])<<12)|(Math.max(0,abc.indexOf(z[i+2]))<<6)|Math.max(0,abc.indexOf(z[i+3]));o[j++]=n>>16;if(j<o.length)o[j++]=n>>8;if(j<o.length)o[j++]=n;}return new DataView(o.buffer);};
 const data=doc.buffers.map(x=>decode(x.uri));
 function accessor(id){const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],size=a.componentType===5126?4:2,o=(a.byteOffset??0)+(v.byteOffset??0),stride=v.byteStride??n*size,A=a.componentType===5126?Float32Array:Uint16Array,out=new A(a.count*n);if(![5126,5123].includes(a.componentType)||a.sparse)throw Error("unsupported accessor");for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)out[i*n+k]=size===4?data[v.buffer].getFloat32(o+i*stride+k*size,true):data[v.buffer].getUint16(o+i*stride+k*size,true);return out;}
 const root=new T.Group(),nodes=doc.nodes.map(n=>{const o=new T.Bone();o.name=n.name;if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);return o;});
 const sk=doc.skins[0],jointSet=new Set(sk.joints);
 for(const j of sk.joints){for(const k of doc.nodes[j].children??[])nodes[j].add(nodes[k]);}
 root.add(nodes[sk.skeleton]);root.updateMatrixWorld(true);
 const inv=accessor(sk.inverseBindMatrices),skeleton=new T.Skeleton(sk.joints.map(i=>nodes[i]),sk.joints.map((_,i)=>new T.Matrix4().fromArray(inv,i*16)));
 const meshes=doc.meshes[0].primitives.map(p=>{const geom=new T.BufferGeometry();for(const [a,k,n] of [["POSITION","position",3],["JOINTS_0","skinIndex",4],["WEIGHTS_0","skinWeight",4]])geom.setAttribute(k,new T.BufferAttribute(accessor(p.attributes[a]),n));const m=new T.SkinnedMesh(geom,new T.MeshBasicMaterial());root.add(m);m.bind(skeleton,new T.Matrix4());return m;});
 const reference=skin.preparePortableSkin(input),mixer=new T.AnimationMixer(root),tmp=new T.Vector3(),I=[0,0,0,1],dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
 let rotationChecks=0,vertexChecks=0,resetChecks=0,maxAngleError=0,maxSkinError=0,maxBindError=0,frames=0;const results=[];
 function reset(){mixer.stopAllAction();for(const i of sk.joints){const n=doc.nodes[i];nodes[i].position.fromArray(n.translation??[0,0,0]);nodes[i].quaternion.fromArray(n.rotation??I);}root.updateMatrixWorld(true);skeleton.update();}
 function compareSkin(rot,trans,bind=false){const ref=reference.skinPose(rot,trans);for(let j=0;j<meshes.length;j++){const mesh=meshes[j];const pos=mesh.geometry.attributes.position;for(let k=0;k<pos.count;k++){tmp.fromBufferAttribute(pos,k);mesh.applyBoneTransform(k,tmp);const i=3*k,err=Math.hypot(tmp.x-ref[j][i],tmp.y-ref[j][i+1],tmp.z-ref[j][i+2]);if(!Number.isFinite(err)||err>2e-6)throw Error("skin parity "+err);vertexChecks++;maxSkinError=Math.max(maxSkinError,err);if(bind)maxBindError=Math.max(maxBindError,err);}}}
 reset();compareSkin({}, {},true);
 for(const a of doc.animations.filter(a=>a.name.startsWith("Narrative_"))){
  reset();const name=a.name.slice(10),tracks=a.channels.map(ch=>{const s=a.samplers[ch.sampler],node=doc.nodes[ch.target.node];return new T.QuaternionKeyframeTrack(node.name+".quaternion",accessor(s.input),accessor(s.output));}),clip=new T.AnimationClip(a.name,-1,tracks),action=mixer.clipAction(clip).setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
  let max=0;
  for(let k=0;k<=120;k++){const t=clip.duration*k/120;mixer.setTime(t);root.updateMatrixWorld(true);skeleton.update();const expected=sample(name,Math.min(t,clips[name].duration)),actual={};for(const i of sk.joints){const n=doc.nodes[i].name,q=nodes[i].quaternion.toArray(),ref=expected[n]??I,err=4*Math.asin(Math.min(1,dist(q,ref)/2))*180/Math.PI;if(err>.1)throw Error("rotation approximation "+name+" "+n+" "+err);rotationChecks++;max=Math.max(max,err);maxAngleError=Math.max(maxAngleError,err);actual[n]=q;}if(k%30===0)compareSkin(actual,{});frames++;}
  mixer.stopAllAction();root.updateMatrixWorld(true);for(const i of sk.joints){if(dist(nodes[i].quaternion.toArray(),I)>1e-7)throw Error("mixer failed restore");resetChecks++;}
  results.push({name,tracks:tracks.length,duration:clip.duration,maxAngleErrorDeg:max});mixer.uncacheClip(clip);
 }
 return {revision:T.REVISION,frames,rotationChecks,vertexChecks,resetChecks,maxAngleErrorDeg:maxAngleError,maxSkinErrorM:maxSkinError,maxBindErrorM:maxBindError,results};
}
console.log(JSON.stringify(mixerAudit(T,JSON.parse(readFileSync(process.argv[2],'utf8')),b,c,s,e,exp,skin),null,2));
