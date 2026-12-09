// Fixed-tick experimental presentation driver; no native engine integration.
export function createFixedPoseDriver({hz=120,step,render,maxCatchup=30}){
 if(!Number.isInteger(hz)||hz<=0||!Number.isInteger(maxCatchup)||maxCatchup<1||typeof step!=='function'||typeof render!=='function')throw Error('invalid driver');
 let index=0,last=step(0),lastTime=0;
 function sample(t){
  if(!Number.isFinite(t)||t<lastTime)throw Error('invalid render clock');
  const target=Math.floor(t*hz+1e-9);
  if(target-index>maxCatchup)throw Error('catchup limit');
  while(index<target){index++;last=step(index/hz);}
  lastTime=t;
  const age=t-index/hz;
  return {result:Math.abs(age)<1e-10?last:render(t,last),tick:index,age};
 }
 return {sample};
}
