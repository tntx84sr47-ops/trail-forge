// MARINE-14 pre-grasped rope tension and net-line presentation study, not physics or knot simulation.
import {createMarineContactPilot} from './marine11-contact.mjs';
export function fixedRopeSpan(a,b,length,segments=12){
 if(![a,b].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||!Number.isFinite(length)||length<=0||!Number.isInteger(segments)||segments<2||segments>32)throw Error("rope input");
 const dist=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i])),d=dist(a,b);
 if(d>length+1e-9||d<1e-6)return {ok:false,reason:"span outside length"};
 const delta=b.map((v,i)=>v-a[i]),u=delta.map(v=>v/d),down=[0,-1,0],dot=u.reduce((s,v,i)=>s+v*down[i],0),v=down.map((x,i)=>x-dot*u[i]),n=Math.hypot(...v);if(n<.05)return {ok:false,reason:"vertical sag plane ambiguous"};
 const normal=v.map(x=>x/n),points=h=>Array.from({length:segments+1},(_,i)=>{const t=i/segments;return a.map((x,j)=>x+t*delta[j]+normal[j]*h*4*t*(1-t));}),arc=p=>p.slice(1).reduce((s,x,i)=>s+dist(x,p[i]),0);
 let lo=0,hi=length;for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(arc(points(mid))>length)hi=mid;else lo=mid;}
 const p=points((lo+hi)/2);return {ok:true,points:p,length:arc(p),sag:(lo+hi)/2,straightness:d/length};
}
export function marineRopeStudy(doc,{mode="moor",span=.85,slack=.18,effort=.5,segments=12}={}){
 if(!["moor","net"].includes(mode)||![span,slack,effort].every(Number.isFinite)||span<.55||span>1.4||slack<.02||slack>.40||effort<0||effort>1)throw Error("rope study input");
 const rig=createMarineContactPilot(doc),core=rig.id("core"),I=[0,0,0,1],smooth=t=>t*t*(3-2*t),dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),ropeLength=span+.35+slack;
 function sample(t){
 if(!Number.isFinite(t)||t<0||t>1)throw Error("phase");
 // A pre-grasped, two-hand tensioning study. No knot tying or regrasp.
 const s=Math.sin(Math.PI*t)**2,advance=.10*s*effort,base=mode==="moor"?.84:.95,p=rig.rest(),pitch=.08+.07*s*effort;
 p[core]={t:[0,.76-.04*effort,.015],q:[Math.sin(pitch/2),0,0,Math.cos(pitch/2)]};
 const a=[-.175,base+.035*s,.45-advance],b=[.175,base+.035*s,.45-advance],anchor=[.175,mode==="moor"?.55:.22,.45+span],handTargets=[a,b],hands=[],feet=[];
 // Fixed anchor to right hand plus constant straight hand span. Free tail omitted.
 const rope=fixedRopeSpan(b,anchor,ropeLength-.35,segments);if(!rope.ok)return {ok:false,reason:rope.reason,t};
 for(const [i,suffix,sign] of [[0,"R",-1],[1,"L",1]]){
 const target=handTargets[i],wrist=[target[0],target[1]+.05,target[2]],sole=[sign*.16,0,.04],ankle=[sole[0],sole[1]+.095,sole[2]-.105];
 if(!rig.solve(p,"hip."+suffix,"knee."+suffix,"ankle."+suffix,ankle,I,[sign*.2,0,1]))return {ok:false,reason:"unreachable leg",t};
 if(!rig.solve(p,"shoulder."+suffix,"elbow."+suffix,"wrist."+suffix,wrist,I,[sign*.7,-1,-.15]))return {ok:false,reason:"unreachable hand",t};
 for(const f of ["index","middle","ring","little","thumb"])for(let j=1;j<=3;j++){let v=(f==="thumb"?[.35,.45,.22]:[.75,.95,.60])[j-1];p[rig.id(f+"."+suffix+"."+j)].q=[Math.sin(-v/2),0,0,Math.cos(-v/2)];}
 hands.push({suffix,target});feet.push({suffix,target:sole});
 }
 const g=rig.globals(p);for(const c of hands){const w=g[rig.id("wrist."+c.suffix)];c.actual=[w.t[0],w.t[1]-.05,w.t[2]];}for(const c of feet){const a=g[rig.id("ankle."+c.suffix)];c.actual=[a.t[0],a.t[1]-.095,a.t[2]+.105];}
 const points=[a,...rope.points],floor=0,minY=Math.min(...points.map(p=>p[1]));if(minY<floor+.015)return {ok:false,reason:"rope intersects support plane",t};
 return {ok:true,t,mode,pose:p,hands,feet,points,anchor,ropeLength,length:dist(a,b)+rope.length,straightness:rope.straightness,sag:rope.sag,root:p[core].t,minY};
 }
 return {sample,mode,ropeLength};
}
