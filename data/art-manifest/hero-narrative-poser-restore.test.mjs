// Exact Poser.apply extraction, not full game/Poser execution. Review-only.
import {createRequire} from 'node:module';
import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as m from './hero-narrative-web-map.mjs';
const T=createRequire(new URL('../../client/package.json',import.meta.url))('three');
if(T.REVISION!=='187')throw Error('expected r187');
function apply() {
    const C = this.cur;
    const j = this.j;
    j.body.position.y = C.bodyY;
    j.torso.position.y = j.torsoY + C.torsoY;
    j.torso.rotation.set(C.torsoRX, C.torsoRY, C.torsoRZ);
    j.head?.rotation.set(C.headRX, C.headRY, 0);
    j.armL.shoulder.rotation.set(C.sLx, C.sLy, C.sLz);
    j.armR.shoulder.rotation.set(C.sRx, C.sRy, C.sRz);
    if (j.armL.elbow) j.armL.elbow.rotation.x = C.eLx;
    if (j.armR.elbow) j.armR.elbow.rotation.x = C.eRx;
    j.legL.hip.rotation.set(C.hLx, 0, C.hLz);
    j.legR.hip.rotation.set(C.hRx, 0, C.hRz);
    if (j.legL.knee) j.legL.knee.rotation.x = C.kLx;
    if (j.legR.knee) j.legR.knee.rotation.x = C.kRx;
    if (j.legL.foot) j.legL.foot.rotation.x = C.fLx;
    if (j.legR.foot) j.legR.foot.rotation.x = C.fRx;
  }
function auditReset(T,apply,b,c,s,e,m,tilt=0){
 const keys=['bodyY','torsoY','torsoRX','torsoRY','torsoRZ','headRX','headRY','sLx','sLy','sLz','sRx','sRy','sRz','eLx','eRx','hLx','hLz','hRx','hRz','kLx','kRx','fLx','fRx'];
 const obj=()=>new T.Group(),j={body:obj(),torso:obj(),torsoY:.92,head:obj(),armL:{shoulder:obj(),elbow:obj()},armR:{shoulder:obj(),elbow:obj()},legL:{hip:obj(),knee:obj(),foot:obj()},legR:{hip:obj(),knee:obj(),foot:obj()}};
 const anchors={head:j.head,shoulderPositiveX:j.armR.shoulder,shoulderNegativeX:j.armL.shoulder,elbowPositiveX:j.armR.elbow,elbowNegativeX:j.armL.elbow},all={body:j.body,torso:j.torso,...anchors,hipL:j.legL.hip,hipR:j.legR.hip,kneeL:j.legL.knee,kneeR:j.legR.knee,footL:j.legL.foot,footR:j.legR.foot};
 const capture=group=>Object.fromEntries(Object.entries(group).map(([k,o])=>[k,o.quaternion.toArray()]));
 const assign=(group,values)=>{for(const [k,q] of Object.entries(values))group[k].quaternion.fromArray(q);};
 const angle=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])))/2))*180/Math.PI;
 const targets=(yaw,bend,roll)=>({...Object.fromEntries(keys.map(k=>[k,0])),headRY:yaw,sLz:roll,sRz:-roll,eLx:bend,eRx:bend});
 const idle=targets(.12,-.15,.08),next=targets(-.08,-.37,.06),ctx={j,cur:idle};
 const fresh=()=>{for(const o of Object.values(all))o.quaternion.identity();ctx.cur=idle;apply.call(ctx);};
 fresh();ctx.cur=next;apply.call(ctx);const expected=capture(all);
 const basis=m.identityReviewBasis();for(const key of ['elbowPositiveX','elbowNegativeX'])basis[key]=new T.Quaternion().setFromEuler(new T.Euler(0,tilt,0)).toArray();
 const specs={...b.HERO_NARRATIVE_CLIPS,...s.HERO_SOCIAL_CLIPS,...e.HERO_EFFORT_CLIPS};
 const sample=(n,t)=>Object.hasOwn(b.HERO_NARRATIVE_CLIPS,n)?c.sampleMovingPose(n,t):Object.hasOwn(s.HERO_SOCIAL_CLIPS,n)?s.sampleSocialPose(n,t):e.sampleEffortPose(n,t);
 let frames=0,checks=0,leaked=0,maxLeak=0,maxRestored=0;const rows=[];
 for(const [name,def] of Object.entries(specs)){
  let failures=0,worst=0,worstJoint="",worstProgress=0;
  for(let i=0;i<=120;i++){
   const progress=i/120;fresh();const base=capture(anchors),mapped=m.mapNarrativePose(sample(name,progress*def.duration),base,basis);
   assign(anchors,mapped.rotations);ctx.cur=next;apply.call(ctx);
   const bad=capture(all);let err=0;for(const k of Object.keys(all)){const d=angle(bad[k],expected[k]);if(d>worst){worst=d;worstJoint=k;worstProgress=progress;}err=Math.max(err,d);}
   if(err>1e-5){failures++;leaked++;}
   fresh();assign(anchors,mapped.rotations);assign(anchors,base);ctx.cur=next;apply.call(ctx);
   const fixed=capture(all);for(const k of Object.keys(all)){const d=angle(fixed[k],expected[k]);checks++;if(d>1e-8)throw Error("restore failed "+k);maxRestored=Math.max(maxRestored,d);}
   maxLeak=Math.max(maxLeak,err);frames++;
  }
  rows.push({name,failures,worstDeg:worst,worstJoint,worstProgress});
 }
 return {revision:T.REVISION,tilt,frames,leaked,checks,maxLeakDeg:maxLeak,maxRestoredDeg:maxRestored,rows};
}
console.log(JSON.stringify([0,.1,.3].map(tilt=>auditReset(T,apply,b,c,s,e,m,tilt)),null,2));
