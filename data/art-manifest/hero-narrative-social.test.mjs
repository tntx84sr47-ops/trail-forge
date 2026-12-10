import { HERO_NARRATIVE_CLIPS } from './hero-narrative-performance.mjs';
import { sampleMovingPose, sampleMovingTrack } from './hero-narrative-continuity.mjs';
import { HERO_SOCIAL_CLIPS, sampleSocialPose, interruptedSocialPose, SOCIAL_REVIEW_FADE_SECONDS } from './hero-narrative-social.mjs';
import * as map from './hero-narrative-web-map.mjs';
import { readFileSync } from 'node:fs';
function audit(clipData,sample,interrupt,fadeDefaults,base,baseSample,track,api,rig){
 let checks=0;const ck=(v,msg)=>{checks++;if(!v)throw Error(msg);};const I=[0,0,0,1];
 const dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
 const angle=(a,b)=>4*Math.asin(Math.min(1,dist(a,b)/2))*180/Math.PI;
 function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
 const rot=(q,v)=>mul(mul(q,[...v,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
 const add=(a,b)=>a.map((v,i)=>v+b[i]);
 const axis=(x,y,z,a)=>[x*Math.sin(a/2),y*Math.sin(a/2),z*Math.sin(a/2),Math.cos(a/2)];
 const fake=(name,x,y,parent)=>({name,position:{x,y},parent});
 const torso=fake("torso",0,0,null),head=fake("head",0,.84,torso),sn=fake("sn",-.3,.5,torso),sp=fake("sp",.3,.5,torso),en=fake("en",0,-.3,sn),ep=fake("ep",0,-.3,sp);
 const sockets={"gear-hat":{parent:head},"gear-vest":{parent:torso},"gear-glove-l":{parent:en},"gear-glove-r":{parent:ep}};
 const root={getObjectByName:n=>sockets[n]},anchors=api.discoverWebReviewAnchors(root);
 ck(anchors.shoulderPositiveX===sp&&anchors.shoulderNegativeX===sn&&anchors.elbowPositiveX===ep&&anchors.elbowNegativeX===en&&anchors.head===head,"web map");
 sn.position.x=.3;let rejected=false;try{api.discoverWebReviewAnchors(root)}catch{rejected=true;}ck(rejected,"side change rejected");sn.position.x=-.3;
 const eligible={review:true,standing:true,contact:false,heldTool:false,mounted:false,combat:false,locomotion:false,otherOverlay:false};ck(api.reviewEligible(eligible),"eligible");
 for(const k of Object.keys(eligible)){ck(!api.reviewEligible({...eligible,[k]:!eligible[k]}),"blocked "+k);ck(!api.reviewEligible({...eligible,[k]:undefined}),"unknown "+k);}
 const names=Object.values(api.WEB_HERO_NARRATIVE_MAP),baseline=Object.fromEntries(names.map((n,i)=>[n,axis(1,0,0,.08*(i+1))])),basis=Object.fromEntries(names.map((n,i)=>[n,axis(0,1,0,.14*(i+1))]));
 const idBasis=api.identityReviewBasis();
 const jointNames=new Set(rig.skins[0].joints.map(i=>rig.nodes[i].name));
 for(const [a,b] of [["shoulder.L",1],["shoulder.R",-1]])ck(Math.sign(rig.nodes.find(n=>n.name===a).translation[0])===b,"portable physical side");
 function fk(pose){
  const w={};function walk(i,p,q){const n=rig.nodes[i],P=add(p,rot(q,n.translation??[0,0,0])),Q=mul(q,pose[n.name]??n.rotation??I);w[n.name]={P,Q};for(const k of n.children??[])walk(k,P,Q);}
  walk(rig.skins[0].skeleton,[0,0,0],I);return w;
 }
 const neutral=fk({}),metrics={};
 for(const [name,clip] of Object.entries({...base,...clipData})){
  const isNew=Object.hasOwn(clipData,name),fn=isNew?sample:baseSample,n=Math.ceil(clip.duration*240),dt=clip.duration/n;
  let prev=null,peak=0,headPeak=0,keysTotal=0,minWristSide=Infinity,maxDisplacement=0,omitted=0,quatSamples=0,maxFade=0;
  for(const [bone,keys] of Object.entries(clip.tracks)){
   ck(jointNames.has(bone),"portable bone "+bone);keysTotal+=keys.length;
   ck(keys[0][0]===0&&keys.at(-1)[0]===clip.duration,"time endpoints");
   for(let i=0;i<keys.length;i++){const k=keys[i];ck(k.length===4&&k.every(Number.isFinite)&&(!i||k[0]>keys[i-1][0]),"knots");ck(track(keys,k[0]).every((v,j)=>Math.abs(v-k[j+1])<1e-9),"exact knot");}
  }
  for(let i=0;i<=n;i++){
   const t=i*dt,p=fn(name,t),m=api.mapNarrativePose(p,baseline,basis),identity=api.mapNarrativePose(p,baseline,idBasis);
   omitted+=m.omitted.length;ck(m.omitted.length===Object.keys(p).filter(x=>x.startsWith("wrist.")).length,"omissions explicit");
   for(const [k,q] of Object.entries(p)){
    quatSamples++;ck(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-12,"unit source");
    if(i===0||i===n)ck(dist(q,I)<1e-12,"neutral");
    if(prev)peak=Math.max(peak,angle(q,prev[k])/dt);
    if(k==="neck")headPeak=Math.max(headPeak,angle(q,I));
    const dest=api.WEB_HERO_NARRATIVE_MAP[k];if(!dest)continue;
    ck(dist(identity.rotations[dest],mul(baseline[dest],q))<1e-12,"identity basis");
    const v=[.17,-.32,.81],expected=rot(baseline[dest],rot(basis[dest],rot(q,rot([-basis[dest][0],-basis[dest][1],-basis[dest][2],basis[dest][3]],v))));
    ck(Math.hypot(...rot(m.rotations[dest],v).map((x,j)=>x-expected[j]))<1e-12,"basis conjugation");
    if(i===0||i===n)ck(dist(m.rotations[dest],baseline[dest])<1e-12,"rest handoff");
   }
   const world=fk(p);
   for(const k of ["core","hip.L","hip.R","knee.L","knee.R","ankle.L","ankle.R"])ck(Math.hypot(...world[k].P.map((v,j)=>v-neutral[k].P[j]))<1e-12,"fixed lower body");
   for(const [s,sign] of [["L",1],["R",-1]]){const w=world["wrist."+s].P;minWristSide=Math.min(minWristSide,w[0]*sign);maxDisplacement=Math.max(maxDisplacement,Math.hypot(...w.map((v,j)=>v-neutral["wrist."+s].P[j])));}
   prev=p;
  }
  ck(peak<160,"peak authored rate");
  if(isNew){const f=fadeDefaults[name],steps=Math.ceil(f*240);for(let i=0;i<=48;i++){
   const t=clip.duration*i/48;let p=interrupt(name,t,t);
   for(let j=1;j<=steps;j++){const q=interrupt(name,t+j*f/steps,t);for(const k of Object.keys(q)){const rate=angle(q[k],p[k])/(f/steps);ck(rate<160,"fade rate "+name+" "+rate);maxFade=Math.max(maxFade,rate);}p=q;}
   for(const q of Object.values(p))ck(dist(q,I)<1e-12,"fade neutral");
  }}
  metrics[name]={keys:keysTotal,quatSamples,peakRate:peak,maxHeadAngle:headPeak,minSignedWristX:minWristSide,maxWristDisplacement:maxDisplacement,omittedSamples:omitted,maxFadeRate:isNew?maxFade:null};
 }
 return {checks,metrics};
}
const rig=JSON.parse(readFileSync(process.argv[2],'utf8'));
console.log(JSON.stringify(audit(HERO_SOCIAL_CLIPS,sampleSocialPose,interruptedSocialPose,SOCIAL_REVIEW_FADE_SECONDS,HERO_NARRATIVE_CLIPS,sampleMovingPose,sampleMovingTrack,map,rig),null,2));
