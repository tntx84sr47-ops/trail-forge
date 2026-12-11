import {initialFaunaVisual,advanceFaunaVisual,readFaunaSignals,faunaSuggestedClip} from "./fauna02-reaction-state.mjs";
import {composeFaunaReaction} from "./fauna02-reaction-pose.mjs";
// A replayable host signal fixture, not an AI simulation. Every event replaces the prior input.
export const faunaReactionScenario=Object.freeze([
 {at:0,input:{intent:"calm"}},
 {at:2,input:{intent:"inspect",interest:.8,bearing:-1.05}},
 {at:4,input:{intent:"alert",sound:.9,bearing:1.35,nearby:.5}},
 {at:5,input:{intent:"retreat",threat:1,bearing:1.35}},
 {at:6.5,input:{intent:"alert",threat:.25,bearing:.55}},
 {at:9,input:{intent:"forage",interest:.45}},
 {at:12,input:{intent:"calm",rain:1,wind:.75}},
 {at:42,input:{intent:"calm",rain:0,wind:.15}},
 {at:120,input:{intent:"calm"}}
].map(e=>Object.freeze({at:e.at,input:Object.freeze(e.input)})));
export function sampleFaunaTimeline(species,seed,events,times){
 if(!Array.isArray(events)||!events.length||events[0].at!==0||!Array.isArray(times))throw Error("timeline");
 for(let i=0;i<events.length;i++){const e=events[i];if(!Number.isFinite(e.at)||e.at<0||(i&&e.at<=events[i-1].at))throw Error("event order");readFaunaSignals(e.input);}
 for(let i=0;i<times.length;i++)if(!Number.isFinite(times[i])||times[i]<0||(i&&times[i]<times[i-1]))throw Error("sample order");
 let state=initialFaunaVisual(species,seed),cursor=0,t=0;const out=[];
 const step=(end,input)=>{while(end-t>10){state=advanceFaunaVisual(state,input,10);t+=10;}state=advanceFaunaVisual(state,input,Math.max(0,end-t));t=end;};
 for(const end of times){while(cursor+1<events.length&&events[cursor+1].at<=end){step(events[cursor+1].at,events[cursor].input);cursor++;}step(end,events[cursor].input);out.push({...state,time:end});}
 return out;
}
export function bakeFaunaReactionTrack(mesh,poseFn,{events=faunaReactionScenario,duration=12,fps=30,seed=1,baseClip="idle"}={}){
 if(!Number.isFinite(duration)||duration<=0||duration>180||!Number.isInteger(fps)||fps<15||fps>60)throw Error("track range");
 const n=Math.ceil(duration*fps),times=Array.from({length:n+1},(_,i)=>duration*i/n),states=sampleFaunaTimeline(mesh.kind,seed,events,times),basePeriod=poseFn(mesh,baseClip,0).period;
 const frames=states.map((s,i)=>{const base=poseFn(mesh,baseClip,times[i]/basePeriod),p=composeFaunaReaction(mesh,base,s);return {time:times[i],rootY:p.rootY,rotations:p.rotations,material:p.material,hostIntent:s.intent,suggestedClip:faunaSuggestedClip(mesh.kind,s.intent)};});
 // Preserve shortest quaternion arc for any downstream interpolation.
 for(let i=1;i<frames.length;i++)for(let j=0;j<frames[i].rotations.length;j++){const a=frames[i-1].rotations[j],b=frames[i].rotations[j];if(a.reduce((s,x,k)=>s+x*b[k],0)<0)frames[i].rotations[j]=b.map(x=>-x);}
 return {schema:"trail-frontier/fauna-visual-track@1",species:mesh.kind,tier:mesh.tier,seed,baseClip,duration,fps,axes:"+Y up,+Z forward",quaternionOrder:"xyzw",space:"local bind-relative rotation",rootTranslation:"Y only; no world movement",loop:false,bones:mesh.bones.map(b=>b.name),frames};
}
