function trim(s,kind,minT,maxT){ const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),len=a=>Math.hypot(...a),I=[1,0,0,0,1,0,0,0,1];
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

 const {nodes,rows,dt}=parse(s);const idx=Object.fromEntries(nodes.map(n=>[n.name,n.id]));
 const L=['Left','Right'].reduce((sum,side)=>sum+len(nodes[idx[side+'Leg']].offset)+len(nodes[idx[side+'Foot']].offset),0)/2;
 const names=['LeftLeg','RightLeg','LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftToeBase__end','RightToeBase__end','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','Spine1','Head'];
 const poses=rows.map(row=>fk(nodes,row));const roots=poses.map(f=>f[0].p);const yaw=poses.map(f=>Math.atan2(f[0].R[2],f[0].R[8]));const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const p=poses.map((f,i)=>names.map(n=>mul(mv(rot('Y',-yaw[i]*180/Math.PI),sub(f[idx[n]].p,roots[i])),1/L)));
 const v=p.map((_,i)=>p[Math.min(i+1,p.length-1)].map((b,k)=>mul(sub(b,p[Math.max(i-1,0)][k]),1/(2*dt))));
 const rvel=roots.map((x,i)=>mul(sub(roots[Math.min(i+1,roots.length-1)],roots[Math.max(i-1,0)]),1/(2*dt*L)));
 const rms=values=>Math.sqrt(values.reduce((a,b)=>a+b*b,0)/values.length);
 let best=null,count=0;
 for(let i=2;i<rows.length-1;i+=2)for(let n=Math.ceil(minT/dt);n<=Math.floor(maxT/dt);n+=2){
 const j=i+n;if(j>=rows.length-1)break;
 const dyaw=angle(yaw[i],yaw[j]);if(dyaw>.45)continue;
 const dp=p[i].map((a,k)=>len(sub(a,p[j][k]))),dv=v[i].map((a,k)=>len(sub(a,v[j][k]))),pose=rms(dp),feet=rms(dp.slice(0,8)),velocity=rms(dv),rootV=len(sub(rvel[i],rvel[j])),rootY=Math.abs(roots[i][1]-roots[j][1])/L;
 const delta=mul(sub(roots[j],roots[i]),1/L);
 let rootExcursion=0,footExcursion=0;
 if(kind==='idle'){for(let k=i;k<=j;k++){rootExcursion=Math.max(rootExcursion,len(sub(roots[k],roots[i]))/L);for(const name of ['LeftToeBase','RightToeBase','LeftToeBase__end','RightToeBase__end'])footExcursion=Math.max(footExcursion,len(sub(poses[k][idx[name]].p,poses[i][idx[name]].p))/L);}}
 else if(Math.hypot(delta[0],delta[2])<.25)continue;
 let score=pose+feet*.5+velocity*.035+rootV*.025+rootY*.35+dyaw*.12+(kind==='idle'?rootExcursion*2+footExcursion*2:0);
 count++;if(!best||score<best.score)best={start:i,end:j,duration:n*dt,score,pose,feet,velocity,rootV,rootY,dyaw,delta,rootExcursion,footExcursion,maxPose:Math.max(...dp),searchPairs:0};
 }
 if(!best)return {status:'no candidate',count};best.searchPairs=count;
 const header=s.split(/\bMOTION\b/)[0],raw=s.split(/\bMOTION\b/)[1].trim().split(/\r?\n/).slice(2).filter(l=>l.trim());
 const selected=raw.slice(best.start,best.end+1);if(selected.length!==best.end-best.start+1)throw Error('trim count');
 const trimmed=header+"MOTION\nFrames: "+selected.length+"\nFrame Time: "+dt.toFixed(7)+"\n"+selected.join("\n")+"\n";
 const parsed=parse(trimmed);if(parsed.rows.length!==selected.length||parsed.rows.some((row,k)=>row.some((v,c)=>v!==rows[k+best.start][c])))throw Error('trim drift');
 return {best,trimmed};
}

import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [dir,out,manifestPath]=process.argv.slice(2);
if(!dir||!out||!manifestPath)throw Error('usage: node trim-source.mjs CMU_ROOT OUTPUT MANIFEST');
const m=JSON.parse(readFileSync(manifestPath,'utf8'));
mkdirSync(out,{recursive:true});
for(const row of m.rows){const bytes=readFileSync(join(dir,row.sourceFile));const hash=buf=>createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');if(hash(bytes)!==row.sourceBlob)throw Error('source mismatch '+row.id);const v=trim(bytes.toString('utf8'),row.id,row.minT,row.maxT);if(JSON.stringify(v.best)!==JSON.stringify(row.metrics))throw Error('metrics mismatch '+row.id);if(row.output){const b=Buffer.from(v.trimmed,'utf8');if(hash(b)!==row.output.blob)throw Error('output mismatch '+row.id);writeFileSync(join(out,row.output.file),b);}}
