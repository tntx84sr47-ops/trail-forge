// Dynamic contact replay on an analytic plane; presentation pilot only.
function dynamicModule(){
 const names=['FL','FR','HL','HR'], G={Walk:{offset:[.25,.75,0,.5],duty:.65,rate:1.12},Trot:{offset:[0,.5,.5,0],duty:.48,rate:1.62},Canter:{offset:[.52,.72,.15,0],duty:.43,rate:1.75},Gallop:{offset:[.64,.83,.16,0],duty:.34,rate:2.05}};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a)),wrap=x=>(x%1+1)%1,cl=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=cl(x);return x*x*(3-2*x);},mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
 const rot=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));},qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];
 function create(doc,bytes,solver,pilot,legs){
 const nodes=doc.nodes,ids=new Map(nodes.map((n,i)=>[n.name,i])),parent=nodes.map(()=>-1),root=ids.get('trunk');nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 function read(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type],s=a.componentType===5126?4:2;if(!n||![5126,5123].includes(a.componentType)||v.buffer!==0||a.sparse)throw Error('unsupported accessor');return Array.from({length:a.count},(_,j)=>Array.from({length:n},(_,k)=>{const p=(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||n*s)+k*s;return s===4?dv.getFloat32(p,true):dv.getUint16(p,true);}));}
 const prim=doc.meshes[0].primitives[3],positions=read(prim.attributes.POSITION),joints=read(prim.attributes.JOINTS_0),weights=read(prim.attributes.WEIGHTS_0);
 const data=legs.map(leg=>{const ankle=ids.get('ankle.'+leg.id),j=doc.skins[0].joints.indexOf(ankle),rest=add(leg.hip,[0,-leg.u-leg.l,0]),verts=positions.filter((_,i)=>joints[i][0]===j&&weights[i][0]===1).map(p=>sub(p,rest));if(!verts.length)throw Error('missing rigid hoof vertices');return {...leg,ankle,verts};});
 function globals(p){const cache=[];function get(i){if(cache[i])return cache[i];const a=p[i],j=parent[i];if(j<0)return cache[i]=a;const b=get(j);return cache[i]={t:add(b.t,rot(b.q,a.t)),q:qm(b.q,a.q)};}return nodes.map((_,i)=>get(i));}
 const speed=Object.fromEntries(doc.animations.map(a=>[a.name,a.extras.referenceSpeed]));
 function replay({from,to,phase,destinationPhase=phase,duration=.45,hz=120,slopeX=0,slopeZ=0,lock=true,continuous=true,entryRamp=.075}){
 if(!G[from]||!G[to]||![phase,destinationPhase,duration,hz,slopeX,slopeZ,entryRamp].every(Number.isFinite)||entryRamp<0||entryRamp>.2||duration<=0||duration>3||hz<30||hz>240||Math.hypot(slopeX,slopeZ)>.5)throw Error('invalid replay');
 const normal=unit([-slopeX,1,-slopeZ]),height=(x,z)=>x*slopeX+z*slopeZ,n=Math.ceil(duration*hz),dt=duration/n;let distance=0,lastV=0,last=null,anchors={},release={},entry={},frames=[],metrics={frames:n+1,accepted:0,rejected:0,lockedIntervals:0,baselineSlip:0,correctedSlip:0,baselinePenetration:0,correctedPenetration:0,maxRootStep:0,maxTargetError:0,maxLockReleaseStep:0,maxTouchdownStep:0,maxRootRotationStepDeg:0,maxFootStep:0,nominalSlip:0,nominalBaselineSlip:0};
 for(let i=0;i<=n;i++){const time=i*dt,u=sm(i/n),a=phase+time*G[from].rate,b=destinationPhase+time*G[to].rate,v=speed[from]*(1-u)+speed[to]*u;if(i)distance+=(lastV+v)*dt/2;lastV=v;
 const raw=pilot.pose(from,a,to,u,b).horsePose,baseline=raw.map(x=>({t:[...x.t],q:[...x.q]}));baseline[root].t[1]+=height(distance,0);
 const bg=globals(baseline),feet={},meta={};
 for(let k=0;k<4;k++){const leg=data[k],g=bg[leg.ankle],c=add(add(g.t,rot(g.q,leg.sole)),[distance,0,0]),ca=wrap(a-G[from].offset[k])<G[from].duty,cb=wrap(b-G[to].offset[k])<G[to].duty,stance=u<.2?ca:u>.8?cb:ca&&cb;
 const free=[c[0],Math.max(c[1],height(c[0],c[2])),c[2]];let desired=free;
 if(stance&&lock){if(!anchors[leg.id]){anchors[leg.id]=[c[0],height(c[0],c[2]),c[2]];if(i&&entryRamp>0)entry[leg.id]={p:last?.meta[leg.id]?.corrected??free,time};}delete release[leg.id];const e=entry[leg.id];if(e){const w=sm((time-e.time)/entryRamp);desired=mix(e.p,anchors[leg.id],w);if(w>=1)delete entry[leg.id];}else desired=anchors[leg.id];}
 else {if(anchors[leg.id]){release[leg.id]={p:last?.meta[leg.id]?.corrected??anchors[leg.id],time};delete anchors[leg.id];delete entry[leg.id];}const r=release[leg.id];if(r){const w=sm((time-r.time)/.09);desired=mix(r.p,free,w);if(w>=1)delete release[leg.id];}}
 feet[leg.id]={center:sub(desired,[distance,0,0]),normal};meta[leg.id]={stance,locked:stance&&lock&&!entry[leg.id],raw:c,target:desired};
 }
 const nominal=baseline[root].t[1],prior=continuous?last?.solution:null,step=dt*1.44,preferred=prior?prior.rootY+Math.max(-step,Math.min(step,nominal-prior.rootY)):nominal,sol=solver.solve(feet,preferred,{maxCorrection:prior?dt*3:.28,maxTiltDeg:20});let corrected=null,cg=null;
 if(sol.ok){corrected=baseline.map(x=>({t:[...x.t],q:[...x.q]}));corrected[root]={t:sol.rootTranslation,q:sol.rootRotation};for(const [name,q] of Object.entries(sol.rotations))corrected[ids.get(name)].q=q;cg=globals(corrected);metrics.accepted++;}
 else metrics.rejected++;
 for(const leg of data){const m=meta[leg.id],g=bg[leg.ankle];for(const p of leg.verts){const world=add(add(g.t,rot(g.q,p)),[distance,0,0]);metrics.baselinePenetration=Math.max(metrics.baselinePenetration,height(world[0],world[2])-world[1]);}
 if(!cg)continue;const h=cg[leg.ankle],c=add(add(h.t,rot(h.q,leg.sole)),[distance,0,0]);m.corrected=c;metrics.maxTargetError=Math.max(metrics.maxTargetError,len(sub(c,m.target)));for(const p of leg.verts){const world=add(add(h.t,rot(h.q,p)),[distance,0,0]);metrics.correctedPenetration=Math.max(metrics.correctedPenetration,height(world[0],world[2])-world[1]);}
 const old=last?.meta[leg.id];if(old?.corrected)metrics.maxFootStep=Math.max(metrics.maxFootStep,len(sub(c,old.corrected)));if(m.stance&&old?.stance&&old.corrected){metrics.nominalSlip+=Math.hypot(c[0]-old.corrected[0],c[2]-old.corrected[2]);metrics.nominalBaselineSlip+=Math.hypot(m.raw[0]-old.raw[0],m.raw[2]-old.raw[2]);}if(m.locked&&old?.locked&&old.corrected){metrics.lockedIntervals++;metrics.baselineSlip+=Math.hypot(m.raw[0]-old.raw[0],m.raw[2]-old.raw[2]);metrics.correctedSlip+=Math.hypot(c[0]-old.corrected[0],c[2]-old.corrected[2]);}if(m.stance&&old&&!old.stance&&old.corrected)metrics.maxTouchdownStep=Math.max(metrics.maxTouchdownStep,len(sub(c,old.corrected)));if(!m.stance&&old?.stance&&old.corrected)metrics.maxLockReleaseStep=Math.max(metrics.maxLockReleaseStep,len(sub(c,old.corrected)));
 }
 if(corrected&&last?.corrected){metrics.maxRootStep=Math.max(metrics.maxRootStep,len(sub(corrected[root].t,last.corrected[root].t)));metrics.maxRootRotationStepDeg=Math.max(metrics.maxRootRotationStepDeg,2*Math.acos(Math.min(1,Math.abs(dot(corrected[root].q,last.corrected[root].q))))*180/Math.PI);}
 last={meta,corrected,solution:sol.ok?sol:null};frames.push({time,distance,baseline,corrected,meta,reason:sol.ok?null:sol.reason});
 }
 const admissible=metrics.rejected===0&&metrics.correctedPenetration<=.005&&metrics.maxRootStep<=dt*4&&metrics.maxRootRotationStepDeg<=dt*120&&metrics.maxTouchdownStep<=dt*6&&metrics.maxFootStep<=dt*10;return {metrics,frames,admissible,request:{from,to,phase:wrap(phase),destinationPhase:wrap(destinationPhase),duration,hz,slopeX,slopeZ,lock,continuous,entryRamp}};
 }
 function select(options){const baseline=replay(options);let best=baseline.admissible?baseline:null;for(let j=1;j<12;j++){const candidate=replay({...options,destinationPhase:(options.destinationPhase??options.phase)+j/12});if(candidate.admissible&&(!best||candidate.metrics.maxRootStep<best.metrics.maxRootStep))best=candidate;}return {baseline,best};}
 return {replay,select};
 }return {create};
}
export const createHorseDynamicContact = dynamicModule().create;
