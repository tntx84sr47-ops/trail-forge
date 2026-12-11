import { createRequire } from 'node:module';
// Resolve the client-owned dependency rather than adding Three to root dependencies.
const T=createRequire(new URL('../../client/package.json',import.meta.url))('three');
if(T.REVISION!=='187')throw Error('expected locked client Three r187');
import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as exp from './hero-narrative-export.mjs';
import {readFileSync} from 'node:fs';
function auditAdditive(T,input,b,c,s,e,exp){
 const clips={...b.HERO_NARRATIVE_CLIPS,...s.HERO_SOCIAL_CLIPS,...e.HERO_EFFORT_CLIPS},sample=(n,t)=>Object.hasOwn(b.HERO_NARRATIVE_CLIPS,n)?c.sampleMovingPose(n,t):Object.hasOwn(s.HERO_SOCIAL_CLIPS,n)?s.sampleSocialPose(n,t):e.sampleEffortPose(n,t);
 const {doc}=exp.appendNarrativeAnimations(input,clips,sample,60),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const data=doc.buffers.map(x=>{const z=x.uri.split(",")[1],o=new Uint8Array(z.length*3/4-(z.endsWith("==")?2:z.endsWith("=")?1:0));let j=0;for(let i=0;i<z.length;i+=4){const n=(abc.indexOf(z[i])<<18)|(abc.indexOf(z[i+1])<<12)|(Math.max(0,abc.indexOf(z[i+2]))<<6)|Math.max(0,abc.indexOf(z[i+3]));o[j++]=n>>16;if(j<o.length)o[j++]=n>>8;if(j<o.length)o[j++]=n;}return new DataView(o.buffer);});
 function acc(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type],start=(a.byteOffset??0)+(v.byteOffset??0),stride=v.byteStride??4*n;if(a.componentType!==5126||!n||a.sparse)throw Error("unsupported animation accessor");const out=new Float32Array(a.count*n);for(let j=0;j<a.count;j++)for(let k=0;k<n;k++)out[j*n+k]=data[v.buffer].getFloat32(start+j*stride+k*4,true);return out;}
 const root=new T.Group(),nodes=doc.nodes.map(n=>{const x=new T.Bone();x.name=n.name;x.position.fromArray(n.translation??[0,0,0]);x.quaternion.fromArray(n.rotation??[0,0,0,1]);return x;});
 const sk=doc.skins[0];for(const j of sk.joints)for(const k of doc.nodes[j].children??[])nodes[j].add(nodes[k]);root.add(nodes[sk.skeleton]);const mixer=new T.AnimationMixer(root);
 const getClip=n=>{const a=doc.animations.find(x=>x.name===n);return new T.AnimationClip(n,-1,a.channels.map(c=>{const s=a.samplers[c.sampler],k=doc.nodes[c.target.node].name;if(c.target.path==="rotation")return new T.QuaternionKeyframeTrack(k+".quaternion",acc(s.input),acc(s.output));if(c.target.path==="translation")return new T.VectorKeyframeTrack(k+".position",acc(s.input),acc(s.output));throw Error("unsupported track");}));};
 const idleClip=getClip("Idle"),idle=mixer.clipAction(idleClip),I=[0,0,0,1],angles=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])))/2))*180/Math.PI;
 const capture=()=>Object.fromEntries(sk.joints.map(i=>[nodes[i].name,{q:nodes[i].quaternion.toArray(),p:nodes[i].position.toArray()}]));
 const set=(action,t)=>{action.reset().play();action.paused=true;action.time=t;};
 const reset=()=>{mixer.stopAllAction();for(const i of sk.joints){nodes[i].position.fromArray(doc.nodes[i].translation??[0,0,0]);nodes[i].quaternion.fromArray(doc.nodes[i].rotation??I);}};
 const posdiff=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 let checks=0,frames=0;const rows=[];
 const identity=new T.Quaternion();
 for(const [name,def] of Object.entries(clips)){
  const original=getClip("Narrative_"+name),originalValues=original.tracks.map(t=>Array.from(t.values));
  const clip=T.AnimationUtils.makeClipAdditive(original.clone(),0),action=mixer.clipAction(clip),active=new Set(Object.keys(def.tracks));
  if(clip.blendMode!==T.AdditiveAnimationBlendMode)throw Error("not additive");
  let maxError=0,maxEndpoint=0,maxRestore=0,maxUntargeted=0,maxPosition=0;
  for(const idleT of [.15,.75,1.35,2.1,2.85])for(const u of Array.from({length:61},(_,i)=>i/60))for(const weight of [0,.35,1]){
   reset();set(idle,idleT);mixer.update(0);const base=capture();
   set(action,clip.duration*u);action.setEffectiveWeight(weight);mixer.update(0);const mixed=capture(),expected=sample(name,def.duration*u);
   for(const [joint,v] of Object.entries(mixed)){
    const q=active.has(joint)?new T.Quaternion().fromArray(base[joint].q).multiply(identity.clone().slerp(new T.Quaternion().fromArray(expected[joint]),weight)).normalize().toArray():base[joint].q;
    const err=angles(v.q,q),p=posdiff(v.p,base[joint].p);checks+=2;
    if(err>.1||p>1e-7)throw Error("composition "+name+" "+joint+" "+err);
    maxError=Math.max(maxError,err);maxPosition=Math.max(maxPosition,p);
    if(!active.has(joint))maxUntargeted=Math.max(maxUntargeted,err);
    if(u===0||u===1||weight===0)maxEndpoint=Math.max(maxEndpoint,angles(v.q,base[joint].q));
   }
   action.stop();mixer.update(0);const restored=capture();
   for(const [joint,v] of Object.entries(restored)){const err=angles(v.q,base[joint].q),p=posdiff(v.p,base[joint].p);checks+=2;if(err>1e-5||p>1e-7)throw Error("restore");maxRestore=Math.max(maxRestore,err);}
   frames++;
  }
  for(let i=0;i<original.tracks.length;i++)for(let j=0;j<original.tracks[i].values.length;j++){checks++;if(original.tracks[i].values[j]!==originalValues[i][j])throw Error("original mutated");}
  mixer.uncacheClip(clip);rows.push({name,maxErrorDeg:maxError,maxEndpointDeg:maxEndpoint,maxRestoreDeg:maxRestore,maxUntargetedDeg:maxUntargeted,maxPositionM:maxPosition});
 }
 reset();return {revision:T.REVISION,frames,checks,rows};
}

console.log(JSON.stringify(auditAdditive(T,JSON.parse(readFileSync(process.argv[2],'utf8')),b,c,s,e,exp),null,2));
