// MARINE-12 local ferry step study. Inputs require actual dock alignment; no authority or gameplay movement.
import {createMarineContactPilot} from './marine11-contact.mjs';
export function ferryBoardingStudy(doc,{gap=.20, pierY=.57, side=1, direction="board", duration=2.2}={}){
 if(![gap,pierY,duration].every(Number.isFinite)||![-1,1].includes(side)||!["board","leave"].includes(direction)||duration<=0)throw Error("boarding input");
 const deckY=.35,edge=-3.24,pierEnd=edge-gap;
 if(gap<.05||gap>.30||pierY<deckY-.15||pierY>deckY+.28)return {ok:false,reason:"outside reviewed gap/height envelope"};
 const rig=createMarineContactPilot(doc),core=rig.id("core"),q0=[0,0,0,1],smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,footOffset=[0,-.095,.105],start=[pierY,pierEnd-.24],end=[deckY,edge+.34];
 function sample(phase){
  if(!Number.isFinite(phase)||phase<0||phase>1)throw Error("phase");
  const t=direction==="leave"?1-phase:phase,p=rig.rest(),feet=[],rootZ=(start[1]+end[1])/2;
  for(const [suffix,sign] of [["L",1],["R",-1]]){
   const lead=sign===side,u=Math.max(0,Math.min(1,lead?t*2:t*2-1)),v=smooth(u),lift=.31*Math.sin(Math.PI*u)**2;
   const foot=[sign*.13,mix(start[0],end[0],v)+lift,mix(start[1],end[1],v)+(lead?.06:-.06)];
   feet.push({suffix,foot,swing:u>0&&u<1,sign});
  }
  const y=(feet[0].foot[1]+feet[1].foot[1])/2,z=(feet[0].foot[2]+feet[1].foot[2])/2;
  p[core]={t:[0,y+.65,z-.025],q:[Math.sin(.065*Math.sin(Math.PI*t)),0,0,Math.cos(.065*Math.sin(Math.PI*t))]};
  for(const c of feet){const ankle=c.foot.map((x,i)=>x-footOffset[i]);if(!rig.solve(p,"hip."+c.suffix,"knee."+c.suffix,"ankle."+c.suffix,ankle,q0,[c.sign*.15,0,1]))return {ok:false,phase,reason:"unreachable leg"};
   // Small symmetric arm balance. No hand support or grasp claim.
   const a=.18*Math.sin(Math.PI*t),j=rig.id("shoulder."+c.suffix);p[j].q=[Math.sin(a/2),0,0,Math.cos(a/2)];
  }
  const g=rig.globals(p);for(const c of feet){const ankle=g[rig.id("ankle."+c.suffix)];c.actual=ankle.t.map((x,i)=>x+footOffset[i]);}
  return {ok:true,phase,pose:p,feet,root:p[core].t};
 }
 return {ok:true,sample,gap,pierY,deckY,edge,pierEnd,side,direction,duration};
}
export function ferryDeckHeight(mesh,x,z){
 let best=-Infinity;const P=mesh.positions;
 for(let i=0;i<P.length;i+=9){const a=P.slice(i,i+3),b=P.slice(i+3,i+6),c=P.slice(i+6,i+9),u=[b[0]-a[0],b[2]-a[2]],v=[c[0]-a[0],c[2]-a[2]],w=[x-a[0],z-a[2]],d=u[0]*v[1]-u[1]*v[0];if(Math.abs(d)<1e-10)continue;const s=(w[0]*v[1]-w[1]*v[0])/d,t=(u[0]*w[1]-u[1]*w[0])/d;if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8)best=Math.max(best,a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]));}
 return best;
}
export function auditFerryFootClearance(study,mesh,phase){
 const f=study.sample(phase);if(!f.ok)return f;let min=Infinity,supported=0,required=0,eachFoot=true;
 for(const c of f.feet){let count=0;for(const dx of [-.055,0,.055])for(const dz of [-.10,0,.10]){const x=c.actual[0]+dx,z=c.actual[2]+dz,pier=z<=study.pierEnd&&Math.abs(x)<=1.1?study.pierY:-Infinity,h=Math.max(pier,ferryDeckHeight(mesh,x,z));if(Number.isFinite(h)){min=Math.min(min,c.actual[1]-h);if(!c.swing&&Math.abs(c.actual[1]-h)<.018){supported++;count++;}}if(!c.swing)required++;}if(!c.swing&&count<6)eachFoot=false;}
 return {...f,minClearance:min,supported,required,clear:min>=-.005&&eachFoot};
}
