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
function auditFade(T,input,b,c,s,e,exp){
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
 let checks=0,frames=0,schedules=0;const rows=[],Iquat=new T.Quaternion();
 const fadeByName={dawn:.85,resolve:1.25,relief:.65,listen:.85,greeting:1.35,hesitation:.9,recover:.85,wind:.85,prepare:.9};
 const smooth=u=>u*u*u*(10+u*(-15+6*u));
 for(const [name,def] of Object.entries(clips)){
  const clip=T.AnimationUtils.makeClipAdditive(getClip("Narrative_"+name),0),action=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
  action.clampWhenFinished=true;
  const active=new Set(Object.keys(def.tracks)),fade=fadeByName[name];let maxError=0,maxSpeed=0,maxEnd=0,maxPosition=0;
  for(const fraction of [.1,.3,.5,.7,.9]){
   reset();set(idle,.15);set(action,0);let prev=null,prevT=0;
   const at=def.duration*fraction,n=Math.ceil((at+fade)*60);
   for(let i=0;i<=n;i++){
    const t=(at+fade)*i/n,u=Math.max(0,Math.min(1,(t-at)/fade)),w=1-smooth(u),idleTime=(.15+t)%idleClip.duration;
    action.time=Math.min(t,clip.duration);action.setEffectiveWeight(w);idle.time=idleTime;mixer.update(0);const mixed=capture();
    // Sample the identical advancing idle clock without overlay, then restore overlay weight.
    action.setEffectiveWeight(0);mixer.update(0);const base=capture();action.setEffectiveWeight(w);mixer.update(0);
    const expect=sample(name,Math.min(t,def.duration));
    for(const [joint,v] of Object.entries(mixed)){
     const q=active.has(joint)?new T.Quaternion().fromArray(base[joint].q).multiply(Iquat.clone().slerp(new T.Quaternion().fromArray(expect[joint]),w)).normalize().toArray():base[joint].q;
     const err=angles(v.q,q),p=posdiff(v.p,base[joint].p);checks+=2;
     if(err>.1||p>1e-7)throw Error("fade mismatch "+name+" "+joint+" "+err);
     maxError=Math.max(maxError,err);maxPosition=Math.max(maxPosition,p);
     if(active.has(joint)&&prev)maxSpeed=Math.max(maxSpeed,angles(v.q,prev[joint].q)/(t-prevT));
     if(i===n){const endpoint=angles(v.q,base[joint].q);if(endpoint>1e-6)throw Error("fade end");checks++;maxEnd=Math.max(maxEnd,endpoint);}
    }
    prev=mixed;prevT=t;frames++;
   }
   action.stop();mixer.update(0);const after=capture();
   for(const [joint,v] of Object.entries(after)){const err=angles(v.q,prev[joint].q);checks++;if(err>1e-6)throw Error("stop pop");}
   schedules++;
  }
  mixer.uncacheClip(clip);rows.push({name,fadeSeconds:fade,maxErrorDeg:maxError,maxSampledLocalSpeedDegPerSec:maxSpeed,maxEndDeg:maxEnd,maxPositionM:maxPosition});
 }
 reset();return {revision:T.REVISION,frames,checks,schedules,rows};
}

console.log(JSON.stringify(auditFade(T,JSON.parse(readFileSync(process.argv[2],'utf8')),b,c,s,e,exp),null,2));
