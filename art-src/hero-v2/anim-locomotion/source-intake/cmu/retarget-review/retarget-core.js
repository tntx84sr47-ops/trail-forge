function build(gl,inputs){ const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),len=a=>Math.hypot(...a),I=[1,0,0,0,1,0,0,0,1];
 const mm=(a,b)=>Array.from({length:9},(_,i)=>{const r=Math.floor(i/3)*3,c=i%3;return a[r]*b[c]+a[r+1]*b[c+3]+a[r+2]*b[c+6]});
 const mv=(a,b)=>[0,3,6].map(i=>a[i]*b[0]+a[i+1]*b[1]+a[i+2]*b[2]);
 const rot=(axis,d)=>{let a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return axis==='X'?[1,0,0,0,c,-s,0,s,c]:axis==='Y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]};
 function parse(s){
 const [h,m]=s.split(/\bMOTION\b/);if(!m)throw Error('no motion');const t=h.match(/\{|\}|[^\s{}]+/g);let i=0,ch=0,nodes=[];const get=()=>t[i++],expect=x=>{if(get()!==x)throw Error('expected '+x)};
 expect('HIERARCHY');
 function node(parent){const type=get();let name=type==='End'?(expect('Site'),nodes[parent].name+'__end'):get();if(!['ROOT','JOINT','End'].includes(type))throw Error(type);
 expect('{');expect('OFFSET');const offset=[+get(),+get(),+get()];if(offset.some(x=>!Number.isFinite(x)))throw Error('offset');const id=nodes.length,n={id,name,parent,offset,channels:[],start:ch};nodes.push(n);
 if(type!=='End'){expect('CHANNELS');const k=+get();for(let j=0;j<k;j++)n.channels.push(get());ch+=k;}
 while(t[i]!=='}')node(id);expect('}');return id;}
 node(-1);if(i!==t.length||ch!==96||new Set(nodes.map(n=>n.name)).size!==nodes.length)throw Error('hierarchy');
 const lines=m.trim().split(/\r?\n/),count=+lines[0].split(':')[1],dt=+lines[1].split(':')[1];const rows=lines.slice(2).filter(x=>x.trim()).map(x=>x.trim().split(/\s+/).map(Number));if(rows.length!==count||rows.some(f=>f.length!==ch||f.some(x=>!Number.isFinite(x))))throw Error('frames');
 return {nodes,rows,dt};
 }
 function fk(nodes,row){let out=[];for(const n of nodes){let R=I,p=n.offset.slice();for(let j=0;j<n.channels.length;j++){const c=n.channels[j],v=row[n.start+j];if(c.endsWith('position'))p['XYZ'.indexOf(c[0])]+=v;else if(c.endsWith('rotation'))R=mm(R,rot(c[0],v));else throw Error(c);}
 if(n.parent>=0){const par=out[n.parent];p=add(par.p,mv(par.R,p));R=mm(par.R,R);}
 out.push({p,R});}return out;}

const qnorm=q=>mul(q,1/len(q)),qi=q=>[-q[0],-q[1],-q[2],q[3]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const qm=(a,b)=>qnorm([a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]);
const qa=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)))};
function matq(m){const t=m[0]+m[4]+m[8];let q;if(t>0){let s=Math.sqrt(t+1)*2;q=[(m[7]-m[5])/s,(m[2]-m[6])/s,(m[3]-m[1])/s,s/4]}else if(m[0]>m[4]&&m[0]>m[8]){let s=Math.sqrt(1+m[0]-m[4]-m[8])*2;q=[s/4,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]}else if(m[4]>m[8]){let s=Math.sqrt(1+m[4]-m[0]-m[8])*2;q=[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[2]-m[6])/s]}else{let s=Math.sqrt(1+m[8]-m[0]-m[4])*2;q=[(m[2]+m[6])/s,(m[5]+m[7])/s,s/4,(m[3]-m[1])/s]}return qnorm(q)}
const unit=v=>mul(v,1/len(v));const arc=(a,b)=>{a=unit(a);b=unit(b);let d=dot(a,b);if(d<-.999999999999){let v=unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));return [...v,0]}return qnorm([...cross(a,b),1+d])};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(a),unit(b)))))*180/Math.PI;
const names=Object.fromEntries(gl.nodes.map((n,i)=>[n.name,i])),parent={};gl.nodes.forEach((n,i)=>n.children?.forEach(c=>parent[c]=i));
const Q=[0,0,0,1],Z=[0,0,0],rest={};function get(i){if(rest[i])return rest[i];const n=gl.nodes[i],p=parent[i],a=p===undefined?{q:Q,p:Z}:get(p);if(n.matrix)throw Error('matrix node');if((n.scale??[1,1,1]).some(s=>Math.abs(s-1)>1e-5))throw Error('scale not near unit');return rest[i]={q:qm(a.q,n.rotation??Q),p:add(a.p,qa(a.q,n.translation??Z))}}gl.nodes.forEach((n,i)=>get(i));
const specs=[['pelvis','Hips',null,null],['spine_01','LowerBack','spine_02','Spine'],['spine_02','Spine','spine_03','Spine1'],['spine_03','Spine1','neck_01','Neck1'],['neck_01','Neck1','head','Head'],['head','Head',null,null]];
for(const [s,S] of [['l','Left'],['r','Right']])specs.push(['clavicle_'+s,S+'Shoulder','upperarm_'+s,S+'Arm'],['upperarm_'+s,S+'Arm','lowerarm_'+s,S+'ForeArm'],['lowerarm_'+s,S+'ForeArm','hand_'+s,S+'Hand'],['thigh_'+s,S+'UpLeg','calf_'+s,S+'Leg'],['calf_'+s,S+'Leg','foot_'+s,S+'Foot'],['foot_'+s,S+'Foot','ball_'+s,S+'ToeBase']);
const tracks=[],receipt=[];let checks=0;const check=(p,msg)=>{if(!p)throw Error(msg);checks++};
for(const input of inputs){const a=parse(input.trim),b=parse(input.original);check(JSON.stringify(a.nodes)===JSON.stringify(b.nodes),'source hierarchy');const idx=Object.fromEntries(a.nodes.map(n=>[n.name,n.id])),ref=fk(b.nodes,b.rows[0]);const calibration={};
for(const [t,s,tc,sc] of specs){const ti=names[t],si=idx[s];check(ti!==undefined&&si!==undefined,'map');let tq=rest[ti].q;if(tc){const tv=sub(rest[names[tc]].p,rest[ti].p),sv=sub(ref[idx[sc]].p,ref[si].p);check(len(tv)>1e-6&&len(sv)>1e-6,'segment');tq=qm(arc(tv,sv),tq)}calibration[t]=qm(qi(matq(ref[si].R)),tq);}
const frames=Array.from({length:Math.ceil((a.rows.length-1)/4)+1},(_,i)=>Math.min(i*4,a.rows.length-1));
const times=frames.map(i=>i*a.dt),values=Object.fromEntries(specs.map(([t])=>[t,[]]));let worst=0,maxStep=0,preCorrection=0;
for(const i of frames){const f=fk(a.nodes,a.rows[i]),heading=Math.atan2(f[0].R[2],f[0].R[8]),remove=matq(rot('Y',-heading*180/Math.PI));const desired={};
for(const [t,s,tc,sc] of specs){const ti=names[t];let q=qm(qm(remove,matq(f[idx[s]].R)),calibration[t]);if(tc){const local=gl.nodes[names[tc]].translation,aim=qa(remove,sub(f[idx[sc]].p,f[idx[s]].p)),pred=qa(q,local);preCorrection=Math.max(preCorrection,angle(pred,aim));q=qm(arc(pred,aim),q);}desired[ti]=q;}
const world={};function actual(i){if(world[i])return world[i];const p=parent[i],n=gl.nodes[i],pq=p===undefined?Q:actual(p).q,pp=p===undefined?Z:actual(p).p;return world[i]={q:desired[i]??qm(pq,n.rotation??Q),p:add(pp,qa(pq,n.translation??Z))};}
for(const [t,s,tc,sc] of specs){const ti=names[t],w=actual(ti),pq=actual(parent[ti]).q;let q=qm(qi(pq),w.q);const list=values[t],previous=list.at(-1);if(previous&&dot(previous,q)<0)q=mul(q,-1);check(q.every(Number.isFinite)&&Math.abs(len(q)-1)<1e-9,'unit quaternion');if(previous)maxStep=Math.max(maxStep,2*Math.acos(Math.min(1,Math.abs(dot(previous,q))))*180/Math.PI);list.push(q);
if(tc){const tv=sub(actual(names[tc]).p,w.p),sv=qa(remove,sub(f[idx[sc]].p,f[idx[s]].p));const err=angle(tv,sv);worst=Math.max(worst,err);check(err<.002,'direction '+t+' '+err);}}
}
for(const [t] of specs)tracks.push({clip:input.id,node:names[t],name:t,times,values:values[t]});
receipt.push({id:input.id,samples:frames.length,duration:times.at(-1),maxDirectionErrorDeg:worst,maxCorrectionDeg:preCorrection,maxAdjacentLocalRotationDeg:maxStep,tracks:specs.length});
}
return {tracks,receipt,checks};
}

