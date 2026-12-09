// Deterministic curved root trajectory and fixed world-space contact event anchors.
export function motionGait(kind,mode){
 const data={deer:{walk:[1.12,.56,.68,.13,.031,.014,[.5,0,.25,.75]],trot:[.70,.83,.52,.20,.064,.022,[.5,0,0,.5]],gallop:[.52,1.22,.34,.20,.065,.02,[.12,0,.55,.43]]},boar:{walk:[.92,.44,.70,.065,.024,.009,[.5,0,.25,.75]],trot:[.58,.62,.55,.095,.035,.013,[.5,0,0,.5]],run:[.44,.70,.38,.09,.028,.017,[.12,0,.56,.44]]},raccoon:{walk:[.85,.192,.72,.0245,.0084,.005,[.5,0,.25,.75]],trot:[.54,.256,.58,.0336,.0126,.006,[.5,0,0,.5]],run:[.40,.28,.44,.032,.0147,.008,[.15,0,.56,.41]]}}[kind];
 if(!data)throw Error("kind");const a=mode==="stand"?[data.walk[0],0,1,0,data.walk[4]*.35,0,data.walk[6]]:data[mode];if(!a)throw Error("gait");
 const [period,stride,duty,lift,drop,bob,offset]=a;return {period,stride,duty,lift,drop,bob,offset};
}
export function motionPlan(mesh,from,to,cycle,{span=3,curvature=0,origin=[0,0],heading=0}={}){
 if(![cycle,span,curvature,heading,...origin].every(Number.isFinite)||span<2||span>8||Math.abs(curvature)>.8)throw Error("plan inputs");
 const a=motionGait(mesh.kind,from),b=motionGait(mesh.kind,to),sc=mesh.ageProfile?.scale??1,cad=mesh.stage==="juvenile"?.78:mesh.stage==="adultMale"?1.04:1,cl=t=>Math.max(0,Math.min(1,t)),sm=t=>{t=cl(t);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t,blend=u=>sm(u/span),integral=u=>u<=0?0:u>=span?u-span/2:span*((u/span)**3-.5*(u/span)**4),distance=u=>sc*(a.stride*u+(b.stride-a.stride)*integral(u)),time=u=>cad*(a.period*u+(b.period-a.period)*integral(u)),offset=(i,u)=>a.offset[i]+(((b.offset[i]-a.offset[i]+1.5)%1)-.5)*blend(u),q=(i,u)=>u+offset(i,u),duty=u=>mix(a.duty,b.duty,blend(u));
 function path(u){const s=distance(u),yaw=heading+curvature*s,x=origin[0]+(Math.abs(curvature)<1e-10?Math.sin(heading)*s:(Math.cos(heading)-Math.cos(yaw))/curvature),z=origin[1]+(Math.abs(curvature)<1e-10?Math.cos(heading)*s:(Math.sin(yaw)-Math.sin(heading))/curvature);return {x,z,yaw,s};}
 const c=path(cycle),phase=((cycle%1)+1)%1,k=blend(cycle),cfg={};for(const key of ["stride","lift","drop","bob"])cfg[key]=mix(a[key],b[key],k)*sc;cfg.period=mix(a.period,b.period,k)*cad;cfg.duty=duty(cycle);
 function root(fn,n){let lo=n-2,hi=n+2;for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(fn(mid)<n)lo=mid;else hi=mid;}return (lo+hi)/2;}
 function anchor(l,s,e){const p=path((s+e)/2),[x,,z]=l.ankle;return [p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*z,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z,p.yaw];}
 const contacts=mesh.legs.map((l,i)=>{const n=Math.floor(q(i,cycle)),start=root(u=>q(i,u),n),end=root(u=>q(i,u)-duty(u),n),next=root(u=>q(i,u),n+1),nextEnd=root(u=>q(i,u)-duty(u),n+1),p=anchor(l,start,end),v=anchor(l,next,nextEnd),stance=cycle<end||next-end<1e-9,s=stance?0:cl((cycle-end)/(next-end)),w=sm(s);return {leg:i,step:n,stance,world:[mix(p[0],v[0],w),mix(p[1],v[1],w)],yaw:mix(p[2],v[2],w),lift:stance?0:cfg.lift*Math.sin(Math.PI*s)**2,start,end,next};});
 return {from,to,cycle,phase,blend:k,time:time(cycle),root:c,speed:cfg.stride/cfg.period,curvature,cfg,contacts};
}
