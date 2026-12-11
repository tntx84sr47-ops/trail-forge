// Pure visual schedule. Host supplies time, optional alarm, and gaze bearing. No AI changes.
export function faunaEyeState(kind,time,{seed=1,alarm=0,lookX=0,front=0}={}){
 const p={deer:{interval:5.7,close:.085,hold:.026,open:.135,yaw:.19,pitch:.085},boar:{interval:4.8,close:.10,hold:.032,open:.15,yaw:.13,pitch:.065},raccoon:{interval:4.1,close:.075,hold:.026,open:.115,yaw:.21,pitch:.09}}[kind];
 if(!p||!Number.isFinite(time)||time<0||!Number.isSafeInteger(seed)||![alarm,lookX,front].every(Number.isFinite)||alarm<0||alarm>1||Math.abs(lookX)>1||Math.abs(front)>1)throw Error("eye state");
 const h=i=>{let n=Math.imul((i|0)^(seed|0),0x45d9f3b)>>>0;n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;return ((n^(n>>>16))>>>0)/4294967295;},sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 // Bounded jitter per fixed interval; event windows cannot overlap.
 const cell=Math.floor(time/p.interval+1e-12),offset=.4+h(cell)*(p.interval-.8),t=time-cell*p.interval-offset;
 let blink=t<0?0:t<p.close?sm(t/p.close):t<p.close+p.hold?1:t<p.close+p.hold+p.open?1-sm((t-p.close-p.hold)/p.open):0;
 const micro=Math.sin(time*2.1+h(991)*6.283)*.008*(1-alarm),yaw=p.yaw*lookX+micro,pitch=p.pitch*front*(.4+.6*alarm);
 return {blink,yaw,pitch,eventStart:cell*p.interval+offset,interval:p.interval,close:p.close,hold:p.hold,open:p.open};
}
export function faunaEyeEligibility({tier,pixels,visible=true}){
 if(!["near","mid","far","hidden"].includes(tier)||!Number.isFinite(pixels)||pixels<0)throw Error("eye eligibility");
 // Optional very close inspection only. Preserve existing default LOD assets/budgets.
 return {enabled:visible&&tier==="near"&&pixels>=240,segments:16,reason:"close-only optical attachments; host must verify native budget"};
}
