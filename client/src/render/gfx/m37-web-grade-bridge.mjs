/** Optional legacy TimeGrade continuity: one filtered state shared by exposure and CSS grade.
 * Call once per frame with fresh legacy target; no renderer or DOM ownership. */
const FIELDS=['night','gold','blue','dawn','gloom','exposure','fogMul'];
const TAU=.65, MAX_DT=.1;
function valid(g){
 if(!g)return false;
 for(let i=0;i<5;i++){const v=g[FIELDS[i]];if(!Number.isFinite(v)||v<0||v>1)return false;}
 return Number.isFinite(g.exposure)&&g.exposure>=1&&g.exposure<=2&&Number.isFinite(g.fogMul)&&g.fogMul>=1&&g.fogMul<=4;
}
export function createM37WebGradeBridge(){
 let ready=false;
 const state={night:0,gold:0,blue:0,dawn:0,gloom:0,exposure:1,fogMul:1};
 const reset=()=>{ready=false;};
 // Returned state is borrowed for the current frame only; do not mutate or retain it.
 function step(target,dt,admitted){
  if(admitted!==true||!Number.isFinite(dt)||dt<0||!valid(target)){reset();return target;}
  if(!ready){for(const k of FIELDS)state[k]=target[k];ready=true;return target;}
  const alpha=-Math.expm1(-Math.min(dt,MAX_DT)/TAU);
  for(const k of FIELDS)state[k]+=(target[k]-state[k])*alpha;
  return state;
 }
 return {step,reset};
}
