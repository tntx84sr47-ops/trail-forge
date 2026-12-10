/** Optional continuity of the existing FogExp2 density; post-legacy writer only.
 * No shader, render target, fog color, game state or quality ownership. */
const TAU=.45, RATE=1, MAX_DT=.1;
export function createM37WebFogBridge(){
 let ready=false,logDensity=0;
 const reset=()=>{ready=false;};
 function step(fog,dt,admitted){
  const density=fog?.density;
  if(admitted!==true||fog?.isFogExp2!==true||!Number.isFinite(dt)||dt<0||!Number.isFinite(density)||density<=0||density>.02){reset();return false;}
  const target=Math.log(density);
  if(!ready){logDensity=target;ready=true;return true;}
  const d=Math.min(MAX_DT,dt),difference=target-logDensity,sign=Math.sign(difference),distance=Math.abs(difference);
  // Exact integration for a constant target: limited log-rate, then exponential ease.
  const knee=RATE*TAU;
  let remaining;
  if(distance>knee){const linearTime=(distance-knee)/RATE;remaining=d<=linearTime?distance-RATE*d:knee*Math.exp(-(d-linearTime)/TAU);}
  else remaining=distance*Math.exp(-d/TAU);
  logDensity=target-sign*remaining;
  fog.density=Math.exp(logDensity);
  return true;
 }
 return {step,reset};
}
