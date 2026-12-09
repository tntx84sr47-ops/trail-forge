// FAUNA-02F: presentation-only semantic contract. No AI, gameplay or position writes.
export const faunaProfiles=Object.freeze({
 deer:Object.freeze({attack:.14,release:.95,wetIn:18,wetOut:85,ear:.17,head:.075,neck:.055,tail:.10,yaw:.13,wind:.06}),
 boar:Object.freeze({attack:.22,release:1.30,wetIn:24,wetOut:105,ear:.105,head:.045,neck:.040,tail:.055,yaw:.08,wind:.035}),
 raccoon:Object.freeze({attack:.18,release:.72,wetIn:15,wetOut:72,ear:.13,head:.065,neck:.04,tail:.07,yaw:.14,wind:.045})
});
export const faunaIntents=Object.freeze(["calm","forage","inspect","alert","retreat","travel"]);
const unit=(v,n)=>{if(!Number.isFinite(v)||v<0||v>1)throw Error(n+" 0..1");return v;};
export function readFaunaSignals(input={}){
 const intent=input.intent??"calm";if(!faunaIntents.includes(intent))throw Error("unknown visual intent");
 const bearing=input.bearing??0;if(!Number.isFinite(bearing)||Math.abs(bearing)>Math.PI)throw Error("bearing radians [-pi,pi]");
 // Threat, sound, weather and intent are supplied by an authoritative host; this layer never infers game actions.
 return {intent,threat:unit(input.threat??0,"threat"),sound:unit(input.sound??0,"sound"),rain:unit(input.rain??0,"rain"),wind:unit(input.wind??0,"wind"),bearing,nearby:unit(input.nearby??0,"nearby"),interest:unit(input.interest??0,"interest")};
}
export function faunaVisualTarget(species,input){
 if(!Object.hasOwn(faunaProfiles,species))throw Error("species");const s=readFaunaSignals(input);
 const alarm=Math.max(s.threat,s.sound*.78,s.nearby*(species==="deer"?.62:species==="boar"?.27:.42),s.intent==="alert"?.72:s.intent==="retreat"?1:0);
 const curiosity=(1-alarm)*Math.max(s.interest,s.intent==="inspect"?.8:s.intent==="forage"?.42:0);
 const side=Math.sin(s.bearing),attention=Math.max(alarm,curiosity*.55);
 return {alarm,curiosity,wet:s.rain,wind:s.wind,lookX:side*attention,front:Math.cos(s.bearing)*attention,intent:s.intent};
}
export function initialFaunaVisual(species,seed=1){
 if(!Object.hasOwn(faunaProfiles,species)||!Number.isSafeInteger(seed))throw Error("species/seed");
 return {species,seed,time:0,alarm:0,curiosity:0,wet:0,wind:0,lookX:0,front:0,intent:"calm"};
}
export function advanceFaunaVisual(state,input,dt){
 if(!Number.isFinite(dt)||dt<0||dt>10)throw Error("dt seconds [0,10]");
 const p=faunaProfiles[state.species];if(!p)throw Error("species");const t=faunaVisualTarget(state.species,input),s={...state,time:state.time+dt,intent:t.intent};
 // Exact exponential response under a constant host input. dt=0 changes only discrete intent metadata.
 const ease=(key,tau)=>{if(!Number.isFinite(state[key]))throw Error("invalid state "+key);s[key]=t[key]+(state[key]-t[key])*Math.exp(-dt/tau);};
 ease("alarm",t.alarm>state.alarm?p.attack:p.release);ease("curiosity",.45);ease("wet",t.wet>state.wet?p.wetIn:p.wetOut);ease("wind",.38);ease("lookX",.22);ease("front",.25);return s;
}
export function faunaSuggestedClip(species,intent){
 // Advisory only. Host chooses clip, phase and locomotion; no state machine drives movement here.
 const row={deer:{calm:"idle",forage:"graze",inspect:"alert",alert:"alert",retreat:"gallop",travel:"walk"},boar:{calm:"idle",forage:"rooting",inspect:"alert",alert:"alert",retreat:"run",travel:"walk"},raccoon:{calm:"idle",forage:"sniff",inspect:"inspect",alert:"alert",retreat:"run",travel:"walk"}}[species];
 if(!row||!Object.hasOwn(row,intent))throw Error("species/intent");return row[intent];
}
