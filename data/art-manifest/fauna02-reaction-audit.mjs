import {buildDeer} from "./fauna02-deer-mesh.mjs";
import {deerPose,deerSkin} from "./fauna02-deer-motion.mjs";
import {deerTerrainPose} from "./fauna02-deer-terrain.mjs";
import {buildBoar} from "./fauna02-boar-mesh.mjs";
import {boarPose} from "./fauna02-boar-motion.mjs";
import {buildRaccoon} from "./fauna02-raccoon-mesh.mjs";
import {raccoonPose} from "./fauna02-raccoon-motion.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
import {initialFaunaVisual,advanceFaunaVisual} from "./fauna02-reaction-state.mjs";
import {composeFaunaReaction,skinFaunaReaction} from "./fauna02-reaction-pose.mjs";
import {sampleFaunaTimeline,bakeFaunaReactionTrack,faunaReactionScenario} from "./fauna02-reaction-timeline.mjs";
export function auditFaunaReaction(d){
 let checks=0;const ok=(x,m)=>{checks++;if(!x)throw Error(m);},out={checks:0,poses:0,crossingFrames:0,maxCross:0,maxPen:0,maxFootDrift:0,maxNeutralDiff:0,maxPartitionDiff:0,maxTrackQuaternionError:0,profiles:[]};
 const names=["alarm","curiosity","wet","wind","lookX","front"],diff=(a,b)=>Math.max(...names.map(k=>Math.abs(a[k]-b[k]))),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const rows=[["deer",d.buildDeer,(m,c,p)=>c==="gallop"?d.deerTerrainPose(m,c,p):d.deerPose(m,c,p),["idle","alert","graze","walk","trot","gallop"]],["boar",d.buildBoar,d.boarPose,["idle","alert","rooting","walk","trot","run"]],["raccoon",d.buildRaccoon,d.raccoonPose,["idle","alert","sniff","inspect","walk","trot","run"]]];
 const inputs=[{intent:"calm"},{intent:"alert",threat:1,sound:1,nearby:1,bearing:1.57},{intent:"retreat",threat:1,bearing:-1.57,wind:1,rain:1},{intent:"inspect",interest:1,bearing:1.57},{intent:"forage",interest:.8,bearing:-1.57},{intent:"calm",rain:1,wind:1},{intent:"alert",sound:1,bearing:Math.PI}];
 for(const [species,build,poseFn,clips] of rows){
  const init=d.initialFaunaVisual(species,17);
  for(const input of inputs){const a=d.advanceFaunaVisual(init,input,2),snap=JSON.stringify(init);for(const fps of [15,30,60,120]){let s=init;for(let i=0;i<fps*2;i++)s=d.advanceFaunaVisual(s,input,1/fps);const e=diff(a,s);out.maxPartitionDiff=Math.max(out.maxPartitionDiff,e);ok(e<1e-10,"partition");}ok(JSON.stringify(init)===snap,"immutable");}
  const timeline=d.sampleFaunaTimeline(species,17,d.faunaReactionScenario,[0,2,4,5,6.5,9,12,42,120,180]),every=d.sampleFaunaTimeline(species,17,d.faunaReactionScenario,Array.from({length:721},(_,i)=>i/4));for(const s of timeline){const e=diff(s,every[Math.round(s.time*4)]);out.maxPartitionDiff=Math.max(out.maxPartitionDiff,e);ok(e<1e-10,"timeline partition");}
  const high=d.advanceFaunaVisual(init,{threat:1},.3),release=d.advanceFaunaVisual(high,{},1),wet=d.advanceFaunaVisual(init,{rain:1},10),dry=d.advanceFaunaVisual(wet,{},10);ok(high.alarm>.7&&release.alarm<high.alarm&&dry.wet<wet.wet,"envelopes");
  out.profiles.push({species,alarmAt300ms:high.alarm,alarmAfter1s:release.alarm,wetAfter30s:timeline[7].wet,wetAfter78sDry:timeline[8].wet});
  for(const tier of ["near","mid"]){const m=build(tier),body={...m,indices:m.indices.slice(0,(m.parts?.[0]?.count??m.indices.length/3)*3)};
   for(const clip of clips)for(let i=0;i<48;i++){
    const base=poseFn(m,clip,i/48),snap=JSON.stringify(base),old=d.deerSkin(m,base),neutral=d.skinFaunaReaction(m,d.composeFaunaReaction(m,base,init,{strength:0}));
    let e=0;for(let j=0;j<old.positions.length;j++)e=Math.max(e,Math.abs(neutral.positions[j]-old.positions[j]));out.maxNeutralDiff=Math.max(out.maxNeutralDiff,e);ok(e<1e-10,"neutral skin parity");
    for(let k=0;k<inputs.length;k++){const s=d.advanceFaunaVisual(init,inputs[k],2+i/48),p=d.composeFaunaReaction(m,base,s),skin=d.skinFaunaReaction(m,p);out.poses++;
     ok(p.rootY===base.rootY&&p.targets===base.targets&&p.speed===base.speed&&p.phase===base.phase,"base authority");ok(JSON.stringify(base)===snap,"base immutable");
     for(const q of p.rotations)ok(Math.abs(Math.hypot(...q)-1)<1e-10,"unit quaternion");
     for(const l of m.legs){let f=dist(skin.transforms[l.hoof].p,old.transforms[l.hoof].p);out.maxFootDrift=Math.max(out.maxFootDrift,f);ok(f<1e-10,"foot parity");}
     let pen=0;for(let j=1;j<skin.positions.length;j+=3)pen=Math.max(pen,-skin.positions[j]);out.maxPen=Math.max(out.maxPen,pen);ok(pen<1e-7,"ground "+species+" "+clip);
     if(i%4===0){let c=d.deerCrossings(body,skin.positions).length;out.crossingFrames++;out.maxCross=Math.max(out.maxCross,c);ok(c===0,"cross "+species+" "+tier+" "+clip+" "+i+" "+k);}
     ok(p.material.baseColorMultiplier>=.78&&p.material.baseColorMultiplier<=1&&p.material.roughnessMultiplier>=.7&&p.material.roughnessMultiplier<=1,"material limits");
    }
   }
   const track=d.bakeFaunaReactionTrack(m,poseFn,{duration:12,fps:30,seed:17});ok(track.frames.length===361&&track.bones.length===m.bones.length,"track count");
   for(let i=0;i<track.frames.length;i++){const frame=track.frames[i];ok(frame.rotations.length===m.bones.length&&frame.time===12*i/360,"track layout");for(let j=0;j<frame.rotations.length;j++){const q=frame.rotations[j],err=Math.abs(Math.hypot(...q)-1);out.maxTrackQuaternionError=Math.max(out.maxTrackQuaternionError,err);ok(err<1e-10,"track unit");if(i)ok(q.reduce((s,x,k)=>s+x*track.frames[i-1].rotations[j][k],0)>=0,"track hemisphere");}}
  }
 }
 for(const fn of [()=>d.initialFaunaVisual("bad"),()=>d.advanceFaunaVisual(d.initialFaunaVisual("deer"),{rain:2},1),()=>d.advanceFaunaVisual(d.initialFaunaVisual("deer"),{},-1),()=>d.sampleFaunaTimeline("deer",1,[{at:1,input:{}}],[2]),()=>d.sampleFaunaTimeline("deer",1,d.faunaReactionScenario,[2,1])]){let caught=false;try{fn()}catch{caught=true}ok(caught,"invalid input");}
 out.checks=checks;return out;
}
console.log(JSON.stringify(auditFaunaReaction({buildDeer,deerPose,deerTerrainPose,deerSkin,buildBoar,boarPose,buildRaccoon,raccoonPose,deerCrossings,initialFaunaVisual,advanceFaunaVisual,composeFaunaReaction,skinFaunaReaction,sampleFaunaTimeline,bakeFaunaReactionTrack,faunaReactionScenario}),null,2));
