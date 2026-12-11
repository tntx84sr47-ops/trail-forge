import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {neckBoundary,neckBridge,matchNeckNormals} from '../src/render/gfx/hero-neck-bridge.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../../data/art-manifest/'+n+'.json',import.meta.url),'utf8'));
const a=load('hero-authored-head'),y=load('hero-authored-morphs'),t=load('hero-authored-age-targets');
const ids=neckBoundary(a.head.positions,a.head.indices,a.head.sourceMap);
assert.equal(ids.length,46);assert.equal(new Set(ids).size,46);
let states=0,minArea=Infinity,maxError=0,refinedStates=0,minRatio=Infinity,maxRatio=0,minDot=1,maxMove=0;const strengths={};let sweepFrames=0,maxStep=0,maxStrengthStep=0;
for(const [age,c,m] of [[14,.28,0],[25,0,0],[42,0,.30]]){
 const morph=k=>a[k].positions.map((x,i)=>x+y[k][i]*(1-c-m)+(t.child[k][i]??y[k][i])*c+(t.old[k][i]??y[k][i])*m);
 const ep=morph('eyes'),mid=k=>{const v=ep.filter((_,i)=>i%3===k);return(Math.min(...v)+Math.max(...v))/2;},off=[mid(0),mid(1)-.03,mid(2)-.14],p=morph('head').map((v,i)=>v-off[i%3]);
 const ref=ids.map(i=>p.slice(3*i,3*i+3));
 const center=[0,2].map(k=>ref.reduce((s,v)=>s+v[k],0)/ref.length),angles=ref.map(v=>Math.atan2(v[2]-center[1],v[0]-center[0]));
 for(let i=0;i<angles.length;i++){const d=(angles[(i+1)%angles.length]-angles[i]+2*Math.PI)%(2*Math.PI);assert.ok(d>0&&d<Math.PI);}
 for(const pitch of [-.17,0,.17])for(const yaw of [-.17,0,.17])for(const roll of [-.17,0,.17]){
  const top=ref.map(([x,y,z])=>{const p=[x,y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];const q=[p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw),p[1],-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw)];return [q[0]*Math.cos(roll)-q[1]*Math.sin(roll),.84+q[0]*Math.sin(roll)+q[1]*Math.cos(roll),q[2]];});
  const b=neckBridge(ref,top),d=neckBridge(ref,top,8,true);assert.ok(b&&d);const bucket=Math.floor(d.anatomyStrength*10)/10;strengths[bucket]=(strengths[bucket]??0)+1;assert.ok(d.anatomyStrength>0&&d.anatomyStrength<=1);
  for(let i=0;i<b.positions.length;i+=3){const v=Math.hypot(...d.positions.slice(i,i+3).map((x,k)=>x-b.positions[i+k]));maxMove=Math.max(maxMove,v);if(i/3<47||i/3>=376)assert.equal(v,0);}
  const cross=(p,ids)=>{const [a,b,c]=ids.map(k=>p.slice(k*3,k*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
  for(let i=0;i<d.indices.length;i+=3){const ix=d.indices.slice(i,i+3),u=cross(b.positions,ix),v=cross(d.positions,ix),a=Math.hypot(...u),q=Math.hypot(...v),ratio=q/a,dot=u.reduce((s,x,k)=>s+x*v[k],0)/(a*q);assert.ok(ratio>=.76-1e-12&&ratio<=1.24+1e-12&&dot>=.97-1e-12);minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);minDot=Math.min(minDot,dot);refinedStates++;}assert.equal(b.positions.length/3,423);assert.equal(b.indices.length/3,736);
  for(let i=0;i<top.length;i++)maxError=Math.max(maxError,Math.hypot(...b.positions.slice((b.steps*(b.count+1)+i)*3,(b.steps*(b.count+1)+i)*3+3).map((v,k)=>v-top[i][k])));
  for(let i=0;i<b.indices.length;i+=3){const [u,v,w]=b.indices.slice(i,i+3).map(j=>b.positions.slice(j*3,j*3+3)),x=v.map((a,k)=>a-u[k]),z=w.map((a,k)=>a-u[k]);minArea=Math.min(minArea,.5*Math.hypot(x[1]*z[2]-x[2]*z[1],x[2]*z[0]-x[0]*z[2],x[0]*z[1]-x[1]*z[0]));states++;}
 }
 // Fine pose sweep: compare correction offsets, not base head motion.
 let previous=null,previousStrength=null;
 for(let i=0;i<=360;i++){
  const a=i*Math.PI/180,pitch=.17*Math.sin(a),yaw=.17*Math.sin(2*a+.4),roll=.17*Math.cos(a);
  const top=ref.map(([x,y,z])=>{const p=[x,y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)],q=[p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw),p[1],-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw)];return [q[0]*Math.cos(roll)-q[1]*Math.sin(roll),.84+q[0]*Math.sin(roll)+q[1]*Math.cos(roll),q[2]];});
  const base=neckBridge(ref,top),d=neckBridge(ref,top,8,true);assert.ok(base&&d);
  const delta=d.positions.map((x,j)=>x-base.positions[j]);
  if(previous){for(let j=0;j<delta.length;j+=3)maxStep=Math.max(maxStep,Math.hypot(delta[j]-previous[j],delta[j+1]-previous[j+1],delta[j+2]-previous[j+2]));maxStrengthStep=Math.max(maxStrengthStep,Math.abs(d.anatomyStrength-previousStrength));}
  previous=delta;previousStrength=d.anatomyStrength;sweepFrames++;
 }
 assert.equal(neckBridge(ref,ref),null);console.log('age',age,'boundary',ids.length);
}
assert.equal(states,59616);assert.equal(maxError,0);assert.ok(minArea>1e-6);
assert.equal(refinedStates,59616);assert.ok(maxMove>.004&&maxMove<.012);assert.equal(sweepFrames,1083);assert.ok(maxStep<.002);console.log({states,minArea,maxError,refinedStates,minRatio,maxRatio,minDot,maxMove,strengths,sweepFrames,maxStep,maxStrengthStep});

let normalStates=0,maxSeamError=0;
for(let pose=-30;pose<=30;pose++){
 const n=46,steps=8,base=[],edge=[];
 for(let j=0;j<n;j++){const a=j/n*2*Math.PI,b=pose*Math.PI/180;edge.push([Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)]);}
 for(let i=0;i<=steps;i++)for(let j=0;j<=n;j++){const a=(j%n)/n*2*Math.PI;base.push(Math.cos(a),0,Math.sin(a));}
 const out=matchNeckNormals(base,edge,n,steps);assert.ok(out);
 for(let i=0;i<=steps;i++)for(let j=0;j<=n;j++){const k=(i*(n+1)+j)*3,v=out.slice(k,k+3);assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12);if(i<=steps-3)assert.ok(v.every((x,c)=>Math.abs(x-base[k+c])<1e-12));if(i===steps)maxSeamError=Math.max(maxSeamError,Math.hypot(...v.map((x,c)=>x-edge[j%n][c])));normalStates++;}
 for(let i=0;i<=steps;i++)assert.deepEqual(out.slice(i*(n+1)*3,i*(n+1)*3+3),out.slice((i*(n+1)+n)*3,(i*(n+1)+n)*3+3));
}
assert.equal(normalStates,25803);assert.ok(maxSeamError<1e-12);assert.equal(matchNeckNormals([],[],46,8),null);console.log({normalStates,maxSeamError});
