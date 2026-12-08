/** Deterministic actor micro-performance. Presentation only; not phoneme lip sync. */
export function actorHash(id,salt=0){let n=2166136261^salt;for(const c of String(id))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0)/4294967296;}

export function actorTemper(id,role='resident'){
 const r=(s)=>actorHash(id,s);
 const elder=role==='elder',child=role==='child',worker=['smith','miner','lumberjack','farmer','horsekeeper'].includes(role);
 return {breathHz:elder?.21:child?.35:.25+r(1)*.08,blinkPeriod:2.9+r(2)*2.5,
 gestureGain:(elder?.65:child?1:.80)*(.85+.3*r(3)),strideGain:elder?.80:child?1.08:.92+.15*r(4),
 shoulder:worker?.045:.025,phase:r(5)*Math.PI*2,hand:r(6)>.25?1:-1};
}

export function actorSample(id,role,t,mode='idle',emotion='neutral',lookYaw=0,lookPitch=0){
 const p=actorTemper(id,role),clamp=(x,a,b)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
 t=Number.isFinite(t)?Math.max(0,t):0;
 const talk=mode==='talk',listen=mode==='listen',walk=mode==='walk',work=mode==='work';
 const phase=t+p.phase,beat=Math.sin(phase*2.1),pulse=Math.max(0,beat)**2;
 const blinkPhase=(t+actorHash(id,7)*p.blinkPeriod)%p.blinkPeriod;
 const blink=blinkPhase<.17?Math.sin(Math.PI*blinkPhase/.17)**1.5:0;
 const warm=emotion==='warm'?1:0,concern=emotion==='concern'?1:0,surprise=emotion==='surprise'?1:0;
 return {blink,breath:Math.sin(phase*p.breathHz*Math.PI*2)*.007,
 headYaw:clamp(lookYaw,-.72,.72)+Math.sin(phase*.73)*.018,
 headPitch:clamp(lookPitch,-.35,.35)+(listen?.037*Math.sin(phase*1.6):talk?.025*beat:0)+concern*.035,
 brow:clamp(.02+surprise*.6+concern*.22+talk*pulse*.09,0,1),
 mouth:talk?(.035+.19*Math.abs(Math.sin(phase*7.7)*Math.cos(phase*2.4))):0,
 smile:warm*.36,torsoRoll:walk?Math.sin(phase*6)*.021*p.strideGain:0,
 gesture:(talk?p.gestureGain*pulse:listen?.10*pulse:0)*p.hand,
 stance:work?0:Math.sin(phase*.50)*p.shoulder};
}
