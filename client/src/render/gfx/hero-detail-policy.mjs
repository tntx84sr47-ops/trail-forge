// Hero lab LOD policy: projected height in CSS pixels; timing is full observed frame interval, not GPU time.
export function selectHeroDetail(current,screenHeight,dt,frameMs,profile,state){
 const h=Number.isFinite(screenHeight)?Math.max(0,screenHeight):0;
 const cap=profile==="phone"?1:2;let wanted=h>=300?2:h>=115?1:0;
 if(current===2&&h>=255)wanted=2;
 if(current===1&&h>=90&&h<345)wanted=1;
 if(current===0&&h<135)wanted=0;
 wanted=Math.min(cap,wanted);
 const valid=Number.isFinite(frameMs)&&frameMs>0&&frameMs<250;
 const step=Math.min(.1,Math.max(0,Number.isFinite(dt)?dt:0));
 const budget=profile==="phone"?22:19;
 if(valid){state.average=state.average?state.average+(frameMs-state.average)*(1-Math.exp(-step*3)):frameMs;
  state.bad=state.average>budget?state.bad+step:0;
  state.good=state.average<budget*.77?state.good+step:0;
  if(state.bad>=1.25){state.penalty=Math.min(cap,state.penalty+1);state.bad=0;state.good=0;}
  if(state.good>=4){state.penalty=Math.max(0,state.penalty-1);state.good=0;}
 }
 return Math.min(wanted,cap-state.penalty);
}

export function heroDetailPolicy(level,profile){
 return {hairTriangles:level===2?3720:level===1?1080:0,faceHz:level===2?60:level===1?24:0,normalDetail:level>=1,allowCpuDqs:level===2&&profile==="desktop",shadow:level>=1};
}
