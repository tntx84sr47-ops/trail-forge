// Fixed-tick experimental presentation driver; no native engine integration.
export function createFixedPoseDriver({hz=120,step,render,maxCatchup=30}){
 if(!Number.isSafeInteger(hz)||hz<=0||!Number.isSafeInteger(maxCatchup)||maxCatchup<1||typeof step!=='function'||typeof render!=='function')throw Error('invalid driver');
 let index=0,last=step(0),lastTime=0,failed=false;
 function sample(t){
  if(failed)throw Error('driver invalidated');
  if(!Number.isFinite(t)||t<lastTime||!Number.isSafeInteger(Math.floor(t*hz)))throw Error('invalid render clock');
  let target=Math.floor(t*hz);
  // Never round a sample just before a tick into the future.
  if(target/hz>t)target--;
  if(Number.isSafeInteger(target+1)&&(target+1)/hz<=t)target++;
  if(target-index>maxCatchup)throw Error('catchup limit');
  try{
   while(index<target){const next=index+1;last=step(next/hz);index=next;}
   const age=t-index/hz,result=age===0?last:render(t,last);
   lastTime=t;return {result,tick:index,age};
  }catch(e){failed=true;throw e;}
 }
 return {sample};
}
