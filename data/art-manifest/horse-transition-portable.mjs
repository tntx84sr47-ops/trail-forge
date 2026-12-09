// M3e: offline phase-selection study; never use to drive authoritative motion.
function transitionModule(){
 const G={Walk:{offset:[.25,.75,0,.5],duty:.65,rate:1.12},Trot:{offset:[0,.5,.5,0],duty:.48,rate:1.62},Canter:{offset:[.52,.72,.15,0],duty:.43,rate:1.75},Gallop:{offset:[.64,.83,.16,0],duty:.34,rate:2.05}};
 const wrap=x=>((x%1)+1)%1,sm=x=>x*x*(3-2*x),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));},qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];
 function create(pilot,doc){const parent=doc.nodes.map(()=>-1);doc.nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));const ids=['FL','FR','HL','HR'].map(s=>doc.nodes.findIndex(n=>n.name==='ankle.'+s));if(ids.some(i=>i<0))throw Error('missing hoof');
 const speed=Object.fromEntries(doc.animations.map(a=>[a.name,a.extras.referenceSpeed]));
 function evaluate(from,to,phase,dst,duration=.45,hz=60){if(!G[from]||!G[to]||![phase,dst,duration,hz].every(Number.isFinite)||duration<=0||hz<20||hz>240)throw Error('invalid transition');const n=Math.ceil(duration*hz),dt=duration/n;let distance=0,last=null,slip=0,peak=0,penetration=0,contactSamples=0,disagreements=0;
 for(let i=0;i<=n;i++){const t=i*dt,u=sm(i/n),a=phase+t*G[from].rate,b=dst+t*G[to].rate,v=speed[from]*(1-u)+speed[to]*u;if(last)distance+=(last.v+v)*dt/2;
 const p=pilot.pose(from,a,to,u,b).horsePose,cache=[];function global(j){if(cache[j])return cache[j];const x=p[j],k=parent[j];if(k<0)return cache[j]=x;const g=global(k);return cache[j]={t:add(g.t,rot(g.q,x.t)),q:qm(g.q,x.q)};}
 const points=ids.map(j=>add(add(global(j).t,rot(global(j).q,[0,-.1106,0])),[distance,0,0]));
 const contact=ids.map((_,k)=>{const ca=wrap(a-G[from].offset[k])<G[from].duty,cb=wrap(b-G[to].offset[k])<G[to].duty;if(ca!==cb)disagreements++;return u<.2?ca:u>.8?cb:ca&&cb;});
 for(let k=0;k<4;k++){penetration=Math.max(penetration,-points[k][1]);if(last&&contact[k]&&last.contact[k]){const d=Math.hypot(points[k][0]-last.points[k][0],points[k][2]-last.points[k][2]);slip+=d;peak=Math.max(peak,d/dt);contactSamples++;}}
 last={points,contact,v};
 }
 return {from,to,phase:wrap(phase),destinationPhase:wrap(dst),duration,slip,peak,penetration,contactSamples,disagreements,score:slip+penetration*2+disagreements*.002+Math.max(0,n-contactSamples)*.005};
 }
 function choose(from,to,phase,duration=.45){const baseline=evaluate(from,to,phase,phase,duration,60);let best=baseline;for(let j=0;j<24;j++){const v=evaluate(from,to,phase,phase+j/24,duration,60);if(v.score<best.score&&v.slip<=baseline.slip+1e-9&&v.penetration<=baseline.penetration+1e-9&&v.contactSamples>=Math.ceil(baseline.contactSamples*.85))best=v;}return {baseline,best};}
 return {evaluate,choose};
 }
 return {create};
}
export const createTransitionPlanner = transitionModule().create;
