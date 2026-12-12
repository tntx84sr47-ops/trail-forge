// Source-motion review only. BVH world forward kinematics; raw distance normalized by leg length.
// CLI: node source-motion-review.mjs /path/to/cmu /path/to/output
function build(manifest, sources) {
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),len=a=>Math.hypot(...a),I=[1,0,0,0,1,0,0,0,1];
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
 const fmt=v=>+v.toFixed(6),vec=a=>a.map(fmt),summary=[],panels=[];let checks=0;
 function check(p){if(!p)throw Error('check failed '+checks);checks++;}
 const keep=['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','LeftToeBase__end','RightUpLeg','RightLeg','RightFoot','RightToeBase','RightToeBase__end','LowerBack','Spine','Spine1','Neck','Neck1','Head','Head__end','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'];
 for(const c of manifest.clips){const {nodes,rows,dt}=parse(sources[c.id]);check(rows.length===c.framesIncludingReference);check(dt===manifest.frameTimeSeconds);const idx=Object.fromEntries(nodes.map(n=>[n.name,n.id]));check(keep.every(n=>n in idx));const leg=['Left','Right'].map(side=>len(nodes[idx[side+'Leg']].offset)+len(nodes[idx[side+'Foot']].offset));const L=(leg[0]+leg[1])/2;
 const poses=rows.map(row=>fk(nodes,row));for(const f of poses){for(const n of nodes){if(n.parent>=0)check(Math.abs(len(sub(f[n.id].p,f[n.parent].p))-len(n.offset))<1e-8);check(f[n.id].p.every(Number.isFinite));}}
 const P=poses.slice(1),root=P.map(p=>p[0].p),speed=root.map((p,i)=>i?len([p[0]-root[i-1][0],p[2]-root[i-1][2]])/(dt*L):0);
 function spans(side){let intervals=[],start=-1;const points=P.map(f=>[f[idx[side+'ToeBase']].p,f[idx[side+'ToeBase__end']].p]);
 // Heuristic low-speed toe pair, not actual pressure/contact. No floor assumption for steps.
 const low=points.map((p,i)=>{if(i<3||i+3>=points.length)return false;return p.every((_,j)=>len(sub(points[i+3][j],points[i-3][j]))/(6*dt*L)<.15);});
 for(let i=0;i<=low.length;i++){if(low[i]&&start<0)start=i;if(!low[i]&&start>=0){if(i-start>=8){const a=points.slice(start,i).map(p=>p[0][1]/L);intervals.push({firstCaptureFrame:start+1,lastCaptureFrame:i,seconds:fmt((i-start)*dt),meanToeYOverLeg:fmt(a.reduce((a,b)=>a+b,0)/a.length)});}start=-1;}}return intervals;}
 const contacts={left:spans('Left'),right:spans('Right')};
 const rootPath=speed.reduce((a,b)=>a+b*dt,0),sort=speed.slice(1).sort((a,b)=>a-b);
 const sample=Array.from({length:6},(_,i)=>Math.round(i*(P.length-1)/5));
 const frames=sample.map(i=>{const f=P[i],origin=f[0].p;const forward=mv(f[0].R,[0,0,1]),yaw=Math.atan2(forward[0],forward[2]),A=rot('Y',-yaw*180/Math.PI);return {frame:i+1,points:Object.fromEntries(keep.map(n=>[n,vec(mul(mv(A,sub(f[idx[n]].p,origin)),1/L))]))}});
 summary.push({id:c.id,sourceBlob:c.gitBlob,sourceJoints:nodes.length,legLengthRaw:vec(leg),durationSeconds:fmt((P.length-1)*dt),horizontalRootPathOverLeg:fmt(rootPath),medianRootSpeedLegsPerSecond:fmt(sort[Math.floor(sort.length/2)]),rootYRangeOverLeg:fmt((Math.max(...root.map(p=>p[1]))-Math.min(...root.map(p=>p[1])))/L),lowSpeedToeIntervals:contacts,frames});
 const edges=keep.filter(n=>n!=='Hips').map(n=>{let par=nodes[idx[n]].parent;while(par>=0&&!keep.includes(nodes[par].name))par=nodes[par].parent;return [nodes[par].name,n]});
 panels.push({id:c.id,edges,frames});}
 const receipt={status:'SOURCE_FK_REVIEW_ONLY',convention:'BVH channel order postmultiply, Y-up source; source distance divided by mean leg length; frame 0 excluded. Toe intervals are low-speed candidates only, not verified contacts.',checks,clips:summary};
 const W=1100,H=panels.length*132+48;let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="#f8fafc"/><text x="20" y="25" font-family="sans-serif" font-size="17" fill="#17253a">CMU captured source skeletons — not retargeted hero / 6 samples per clip</text>';
 for(let row=0;row<panels.length;row++){const p=panels[row],y=42+132*row;svg+='<text x="20" y="'+(y+15)+'" font-family="sans-serif" font-size="14" fill="#17253a">'+p.id+'</text>';
 for(let k=0;k<6;k++){const f=p.frames[k],x=210+155*k,cy=y+60,scale=42,project=a=>[x+scale*(a[0]*.55+a[2]*.84),cy-scale*a[1]];svg+='<line x1="'+(x-47)+'" x2="'+(x+47)+'" y1="'+(cy+49)+'" y2="'+(cy+49)+'" stroke="#d8e0eb"/>';
 for(const [a,b] of p.edges){const u=project(f.points[a]),v=project(f.points[b]),color=b.startsWith('Left')?'#276f9a':b.startsWith('Right')?'#ad563b':'#334155';svg+='<line x1="'+u[0]+'" y1="'+u[1]+'" x2="'+v[0]+'" y2="'+v[1]+'" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round"/>';}
 svg+='<text x="'+x+'" y="'+(y+122)+'" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#526477">f '+f.frame+'</text>';}
 }svg+='</svg>';return {receipt,svg};
}

import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,out]=process.argv.slice(2);
if(!dir||!out)throw Error('usage: node source-motion-review.mjs INPUT OUTPUT');
const manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8')),sources={};
for(const c of manifest.clips){const bytes=readFileSync(join(dir,c.file));const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');if(sha!==c.gitBlob)throw Error('source hash '+c.id);sources[c.id]=bytes.toString('utf8');}
const result=build(manifest,sources);mkdirSync(out,{recursive:true});writeFileSync(join(out,'source-fk-review.json'),JSON.stringify(result.receipt,null,2)+'\n');writeFileSync(join(out,'source-fk-sheet.svg'),result.svg);
