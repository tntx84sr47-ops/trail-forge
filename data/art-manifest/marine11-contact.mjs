// MARINE-11 exact hero rig contact study; fixed seat offset over full cycle, no runtime hook.
import {marineOarPose} from './marine06-waterfx.mjs';
export function createMarineContactPilot(doc){
 const nodes=doc.nodes,ids=new Map(nodes.map((n,i)=>[n.name,i])),id=n=>{if(!ids.has(n))throw Error("missing "+n);return ids.get(n)},parent=nodes.map(()=>-1);nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),I=[0,0,0,1],inv=q=>[-q[0],-q[1],-q[2],q[3]],qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)];
 function qm(a,b){return [...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))]}
 const rot=(q,v)=>qm(qm(q,[...v,0]),inv(q)).slice(0,3);
 function fromTo(a,b){a=unit(a);b=unit(b);let d=dot(a,b);return d<-.999999?[...unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0]:unit([...cross(a,b),1+d])}
 const rest=()=>nodes.map(n=>({t:[...(n.translation||[0,0,0])],q:[...(n.rotation||I)]}));
 function globals(p){let out=[];function f(i){if(out[i])return out[i];let q=p[i],k=parent[i];if(k<0)return out[i]=q;let g=f(k);return out[i]={t:add(g.t,rot(g.q,q.t)),q:qm(g.q,q.q)}}nodes.forEach((_,i)=>f(i));return out}
 const root=id("core");if(nodes.some(n=>n.matrix||n.scale)||parent[root]>=0)throw Error("unsupported rig root");
 function solve(p,first,second,last,target,orientation,pole){
  const a=id(first),b=id(second),c=id(last),g=globals(p),par=g[parent[a]],origin=g[a].t,l1=len(p[b].t),l2=len(p[c].t),d0=sub(target,origin),d=len(d0);
  if(d<Math.abs(l1-l2)+1e-5||d>l1+l2-1e-5)return false;
  const u=unit(d0),v0=sub(pole,mul(u,dot(pole,u)));if(len(v0)<1e-6)return false;const v=unit(v0),along=(l1*l1-l2*l2+d*d)/(2*d),mid=add(origin,add(mul(u,along),mul(v,Math.sqrt(Math.max(0,l1*l1-along*along)))));
  const qa=fromTo(p[b].t,sub(mid,origin)),qb=fromTo(p[c].t,sub(target,mid));p[a].q=qm(inv(par.q),qa);p[b].q=qm(inv(qa),qb);p[c].q=qm(inv(qb),orientation);return true;
 }
 function sample(kind,phase,effort=1,offset=[0,0],stroke="original"){
  if(!["rowboat","ferry"].includes(kind)||!Number.isFinite(phase)||!Number.isFinite(effort)||effort<0||effort>1||!Array.isArray(offset)||offset.length!==2||!offset.every(Number.isFinite))throw Error("sample input");
  if(!["original","compact"].includes(stroke))throw Error("stroke");
  const t=((phase%1)+1)%1,baseZ=kind==="ferry"?-1:.35,pitch=.12*effort*Math.cos(t*Math.PI*2),feetY=kind==="ferry"?.35:.08,rootY=kind==="ferry"?.76:.52,rootZ=baseZ-.24,p=rest(),cs=[];
  p[root]={t:[0,rootY+offset[0],rootZ+offset[1]],q:qx(pitch)};
  for(const [suffix,sign] of [["L",1],["R",-1]]){
   const o=stroke==="compact"?compactMarineOar({kind,side:sign,phase:t,effort}):marineOarPose({kind,side:sign,phase:t,effort}),handQ=fromTo([0,-1,0],o.direction.map(x=>-x)),palm=[0,-.05,0],wrist=sub(o.grip,rot(handQ,palm)),sole=[0,-.095,.105],foot=[sign*.13,feetY,baseZ+.22],ankle=sub(foot,sole);
   if(!solve(p,"shoulder."+suffix,"elbow."+suffix,"wrist."+suffix,wrist,handQ,[sign*.7,-1,-.25])||!solve(p,"hip."+suffix,"knee."+suffix,"ankle."+suffix,ankle,I,[sign*.35,0,1]))return {ok:false,kind,phase:t,effort,reason:"unreachable fixed seat pose"};
   for(const f of ["index","middle","ring","little","thumb"])for(let j=1;j<=3;j++)p[id(f+"."+suffix+"."+j)].q=qx(-(f==="thumb"?[.4,.5,.25]:[.85,1,.65])[j-1]);
   cs.push({suffix,grip:o.grip,footTarget:foot,palm,sole,oar:o});
  }
  const g=globals(p);for(const c of cs){let w=g[id("wrist."+c.suffix)],a=g[id("ankle."+c.suffix)];c.hand=add(w.t,rot(w.q,c.palm));c.foot=add(a.t,rot(a.q,c.sole));}
  return {ok:true,kind,phase:t,effort,pose:p,contacts:cs,root:p[root].t};
 }
 return {sample,globals,rest,solve,id};
}

export function compactMarineOar({kind,side,phase,effort=1}){
 const original=marineOarPose({kind,side,phase,effort}),t=original.phase,ease=x=>x*x*(3-2*x),drive=t<.56,q=drive?ease(t/.56):ease((t-.56)/.44),sweep=drive?-.5+q:.5-q,dip=drive?-.21-.16*Math.sin(Math.PI*q):-.21+.4*Math.sin(Math.PI*q);
 const pivot=original.pivot,len=1.4,dy=(dip-pivot[1])*effort+(.18-pivot[1])*(1-effort),z=effort*Math.sin(sweep)*.85,dx=side*Math.sqrt(Math.max(0,len*len-dy*dy-z*z)),direction=[dx/len,dy/len,z/len],blade=pivot.map((x,i)=>x+direction[i]*len),grip=pivot.map((x,i)=>x-direction[i]*.69);
 return {...original,direction,blade,grip,immersion:Math.max(0,-blade[1])};
}
