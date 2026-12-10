/** Offline fire-light study. Existing admitted slots only; never creates lights.
 * Seconds on a shared presentation clock, relative gains (not lumens).
 * Visibility is supplied by a validated scene/receiver query, never inferred here. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export const fireProfiles=Object.freeze({
 lantern:Object.freeze({amplitude:.035,frequency:.8}),
 hearth:Object.freeze({amplitude:.09,frequency:1.1}),
 forge:Object.freeze({amplitude:.055,frequency:.65})
});
function phase(id){let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);return (h>>>0)/4294967296*2*Math.PI;}
/** Bounded continuous modulation of existing intensity; never changes ranking or shadow ownership.
 * Reduce gain below 1 instead of boosting beyond the admitted command.
 * Caller can choose stable mode for reduced-motion preference. */
export function fireGain(kind,id,seconds,stable=false){
 const p=fireProfiles[kind];
 if(!Object.hasOwn(fireProfiles,kind)||typeof id!=='string'||!id||!finite(seconds)||seconds<0||seconds>1e9||typeof stable!=='boolean')throw Error('Invalid fire sample');
 if(stable)return 1;
 const t=seconds*p.frequency*2*Math.PI,a=phase(id);
 const signal=.55*Math.sin(t+a)+.30*Math.sin(t*1.73+a*2)+.15*Math.sin(t*2.41+a*3);
 return 1-p.amplitude*(1-signal)*.5;
}
/** Offline point-light reference. Smooth edge and finite near-source response.
 * This is not a replacement for Godot's attenuation or visibility implementation. */
export function fireReceiverGain({distance,range,visibility,normalDot}){
 if(![distance,range,visibility,normalDot].every(finite)||distance<0||range<=0||visibility<0||visibility>1||normalDot< -1||normalDot>1)throw Error('Invalid receiver');
 const r=distance/range,edge=1-smooth((r-.7)/.3);
 return edge/(1+16*r*r)*visibility*Math.max(0,normalDot);
}
/** Modulation only, on slots already admitted by quality/ownership policy.
 * The base command array is not mutated; empty slots and unrelated kinds pass through. */
export function modulateAdmittedFire(commands,kindById,seconds,{stable=false}={}){
 if(!Array.isArray(commands)||!kindById||typeof kindById!=='object'||!finite(seconds)||seconds<0||seconds>1e9||typeof stable!=='boolean')throw Error('Invalid commands');
 return commands.map(c=>{
  if(!c||typeof c!=='object'||!finite(c.intensity)||c.intensity<0)throw Error('Invalid command intensity');
  const kind=typeof c.id==='string'&&Object.hasOwn(kindById,c.id)?kindById[c.id]:null;
  if(!kind||!Object.hasOwn(fireProfiles,kind)||c.intensity===0)return {...c};
  return {...c,intensity:c.intensity*fireGain(kind,c.id,seconds,stable)};
 });
}
