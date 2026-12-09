// APPLE-FIRST M3d: engine-neutral mounted contact solver. Original procedural pilot.
function riderModule(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t)),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),I=[0,0,0,1],inv=q=>[-q[0],-q[1],-q[2],q[3]],qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],qz=a=>[0,0,Math.sin(a/2),Math.cos(a/2)],yaw=[0,Math.SQRT1_2,0,Math.SQRT1_2];
 function qm(a,b){return [...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];}
 const rot=(q,v)=>qm(qm(q,[...v,0]),inv(q)).slice(0,3);
 function fromTo(a,b){a=unit(a);b=unit(b);const d=dot(a,b);return d<-.999999?[...unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0]:unit([...cross(a,b),1+d]);}
 function slerp(a,b,t){a=unit(a);b=unit(b);let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995)return unit(mix(a,b,t));const th=Math.acos(cl(d,-1,1));return unit(add(mul(a,Math.sin((1-t)*th)/Math.sin(th)),mul(b,Math.sin(t*th)/Math.sin(th))));}
 function prepare(doc,bytes){const nodes=doc.nodes,ids=new Map(nodes.map((n,i)=>[n.name,i])),parent=nodes.map(()=>-1);nodes.forEach((n,i)=>(n.children||[]).forEach(j=>{parent[j]=i;}));const id=n=>{if(!ids.has(n))throw Error('missing node '+n);return ids.get(n);};
 const dv=bytes&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), cache=new Map();
 function read(i){if(cache.has(i))return cache.get(i);const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],k={SCALAR:1,VEC3:3,VEC4:4}[a.type];if(!dv||!k||a.componentType!==5126||a.sparse||v.buffer!==0)throw Error('unsupported track accessor '+i);const base=(a.byteOffset||0)+(v.byteOffset||0),stride=v.byteStride||4*k;const out=Array.from({length:a.count},(_,j)=>Array.from({length:k},(_,l)=>dv.getFloat32(base+j*stride+l*4,true)));cache.set(i,out);return out;}
 function rest(){return nodes.map(n=>({t:[...(n.translation||[0,0,0])],q:[...(n.rotation||I)]}));}
 function globals(pose){const out=[];function f(i){if(out[i])return out[i];const p=pose[i],j=parent[i];if(j<0)return out[i]=p;const g=f(j);return out[i]={t:add(g.t,rot(g.q,p.t)),q:qm(g.q,p.q)};}nodes.forEach((_,i)=>f(i));return out;}
 function sample(name,phase){const a=doc.animations.find(a=>a.name===name);if(!a)throw Error('missing clip '+name);const p=rest();for(const c of a.channels){const s=a.samplers[c.sampler],times=read(s.input),values=read(s.output);if(s.interpolation!=='LINEAR')throw Error('expected linear track');const t=times.at(-1)[0]*((phase%1+1)%1);let lo=0,hi=times.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(times[m][0]<=t)lo=m;else hi=m;}const u=cl((t-times[lo][0])/(times[hi][0]-times[lo][0]||1)),n=p[c.target.node];if(c.target.path==='rotation')n.q=slerp(values[lo],values[hi],u);else if(c.target.path==='translation')n.t=mix(values[lo],values[hi],u);else throw Error('unsupported track');}return p;}
 return {id,rest,globals,sample,nodes};}
 const styles={Idle:{pitch:.035,lift:0,sway:0,reach:.32},Walk:{pitch:.055,lift:.003,sway:.008,reach:.32},Trot:{pitch:.12,lift:.018,sway:.005,reach:.35},Canter:{pitch:.20,lift:.023,sway:.009,reach:.39},Gallop:{pitch:.33,lift:.038,sway:.006,reach:.43}};
 function chain(a,b,c,target,pole){const l1=len(b),l2=len(c),delta=sub(target,a),d=len(delta);if(d<1e-8||d>l1+l2-1e-6||d<Math.abs(l1-l2)+1e-6)throw Error('unreachable limb '+d+' ['+l1+','+l2+']');const u=unit(delta),v=unit(sub(pole,mul(u,dot(u,pole)))),along=(l1*l1-l2*l2+d*d)/(2*d);if(len(v)<.9)throw Error('degenerate pole');const mid=add(a,add(mul(u,along),mul(v,Math.sqrt(Math.max(0,l1*l1-along*along))))),qa=fromTo(b,sub(mid,a)),qb=fromTo(c,sub(target,mid));return {qa,qb:qm(inv(qa),qb),endQ:qb};}
 function create(horseDoc,horseBytes,heroDoc){const horse=prepare(horseDoc,horseBytes),hero=prepare(heroDoc),root=hero.id('core'),saddleId=horse.id('SaddleAttachment'),bridleId=horse.id('BridleAttachment');
 function pose(gait,phase,next=gait,blend=0,nextPhase=phase){if(!styles[gait]||!styles[next]||!Number.isFinite(phase)||!Number.isFinite(nextPhase)||!Number.isFinite(blend)||blend<0||blend>1)throw Error('invalid gait input');const sample=(g,p)=>g==='Idle'?horse.rest():horse.sample(g,p),a=sample(gait,phase),b=next===gait&&nextPhase===phase?a:sample(next,nextPhase),hp=a.map((p,i)=>({t:mix(p.t,b[i].t,blend),q:slerp(p.q,b[i].q,blend)}));return poseOnHorse(hp,gait,phase,next,blend,nextPhase);}
 function poseOnHorse(hp,gait,phase,next=gait,blend=0,nextPhase=phase,{stabilization=0,acceleration=0,lateralAcceleration=0}={}){if(!styles[gait]||!styles[next]||![phase,nextPhase,blend,stabilization,acceleration,lateralAcceleration].every(Number.isFinite)||blend<0||blend>1||stabilization<0||stabilization>1||Math.abs(acceleration)>20||Math.abs(lateralAcceleration)>20||!Array.isArray(hp)||hp.length!==horse.nodes.length||hp.some(n=>!n||!Array.isArray(n.t)||n.t.length!==3||!n.t.every(Number.isFinite)||!Array.isArray(n.q)||n.q.length!==4||!n.q.every(Number.isFinite)||Math.abs(len(n.q)-1)>1e-6))throw Error('invalid corrected pose or balance');const hg=horse.globals(hp),s=hg[saddleId],br=hg[bridleId];
 const style=(g,p)=>{const v=styles[g],t=p*Math.PI*2;return [v.pitch+(g==='Idle'?0:.025*Math.sin(t)),v.lift*(.5-.5*Math.cos(t*2)),v.sway*Math.sin(t),v.reach];},[pitch,lift,sway,reach]=mix(style(gait,phase),style(next,nextPhase),blend);
 const origin=add(s.t,rot(s.q,[.015,.115+lift,sway])),facing=qm(s.q,yaw),upFacing=qm(slerp(s.q,I,stabilization),yaw),lean=cl(acceleration/9.81,-.35,.35)*.22,bank=cl(lateralAcceleration/9.81,-.35,.35)*.22,coreQ=qm(qm(upFacing,qx(pitch+lean)),qz(bank)),toLocal=p=>rot(inv(coreQ),sub(p,origin)),p=hero.rest();p[root]={t:origin,q:coreQ};const contacts=[];
 const world=(anchor,offset)=>add(anchor.t,rot(anchor.q,offset));
 for(const [side,sign] of [['L',-1],['R',1]]){
 const stirrup=world(s,[.105,-.53,sign*.39]),footQ=facing,sole=[0,-.095,.105],ankle=sub(stirrup,rot(footQ,sole));
 const grip=world(s,[reach,.39,sign*.24]),handQ=qm(facing,qx(-Math.PI/2)),palm=[0,-.05,0],wrist=sub(grip,rot(handQ,palm));
 for(const [first,second,last,target,desired,pole] of [['hip','knee','ankle',ankle,footQ,[-sign*.8,0,1]],['shoulder','elbow','wrist',wrist,handQ,[-sign*.7,-1,-.25]]]){
 const i=hero.id(first+'.'+side),j=hero.id(second+'.'+side),k=hero.id(last+'.'+side),sol=chain(p[i].t,p[j].t,p[k].t,toLocal(target),pole);p[i].q=sol.qa;p[j].q=sol.qb;p[k].q=qm(inv(qm(coreQ,sol.endQ)),desired);}
 for(const f of ['index','middle','ring','little','thumb'])for(let j=1;j<=3;j++)p[hero.id(f+'.'+side+'.'+j)].q=qx(-(f==='thumb'?[.4,.5,.25]:[.85,1,.65])[j-1]);
 const bit=world(br,[0,0,sign*.095]),strapTop=world(s,[.04,-.035,sign*.23]),strap=[strapTop,add(stirrup,rot(s.q,[0,.04,0])),stirrup];
 contacts.push({side,stirrup,grip,bit,strap,sole,palm});
 }
 p[hero.id('neck')].q=qx(-pitch*.65);
 const g=hero.globals(p);
 for(const c of contacts){const ankle=g[hero.id('ankle.'+c.side)],wrist=g[hero.id('wrist.'+c.side)];c.foot=world(ankle,c.sole);c.hand=world(wrist,c.palm);const distance=len(sub(c.bit,c.grip)),slack=.035,control=add(mix(c.bit,c.grip,.5),[0,-Math.sqrt(Math.max(0,(distance+slack)**2-distance**2))*.5,0]);c.rein=Array.from({length:13},(_,i)=>{const t=i/12;return mix(mix(c.grip,control,t),mix(control,c.bit,t),t);});}
 return {horsePose:hp,heroPose:p,contacts,origin,coreQ,saddle:s.t,saddleQ:s.q,bridleQ:br.q};}
 return {pose,poseOnHorse};}
 return {create};
}
export const createMountedPilot = riderModule().create;
