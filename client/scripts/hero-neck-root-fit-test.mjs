import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {neckBoundary,neckBridge} from '../src/render/gfx/hero-neck-bridge.mjs';
import {neckRootFit} from '../src/render/gfx/hero-neck-root-fit.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../../data/art-manifest/'+n+'.json',import.meta.url),'utf8'));
const a=load('hero-authored-head'),y=load('hero-authored-morphs'),t=load('hero-authored-age-targets');
const ids=neckBoundary(a.head.positions,a.head.indices,a.head.sourceMap);
const cross=(p,ix)=>{const [a,b,c]=ix.map(i=>p.slice(i*3,i*3+3)),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
let faces=0,changed=0,minDot=1,minRatio=Infinity,maxRatio=0,maxMove=0,bridgeFaces=0,minBridgeArea=Infinity;
for(const [age,c,m] of [[14,.28,0],[25,0,0],[42,0,.30]]){
 const morph=k=>a[k].positions.map((x,i)=>x+y[k][i]*(1-c-m)+(t.child[k][i]??y[k][i])*c+(t.old[k][i]??y[k][i])*m);
 const ep=morph('eyes'),mid=k=>{const v=ep.filter((_,i)=>i%3===k);return(Math.min(...v)+Math.max(...v))/2;},off=[mid(0),mid(1)-.03,mid(2)-.14],p=morph('head').map((v,i)=>v-off[i%3]);
 const r=neckRootFit(p,a.head.indices,a.head.sourceMap,ids),q=r.positions;
 assert.ok(Math.abs(r.width/r.originalWidth-.76)<1e-12);changed+=r.changed;maxMove=Math.max(maxMove,r.maxMove);
 for(let i=0;i<p.length;i+=3){assert.equal(p[i+1],q[i+1]);if(p[i+1]>=-.06)assert.ok(Math.hypot(p[i]-q[i],p[i+2]-q[i+2])<1e-12);}
 for(let i=0;i<a.head.indices.length;i+=3){const ix=a.head.indices.slice(i,i+3),u=cross(p,ix),v=cross(q,ix),l=Math.hypot(...u),n=Math.hypot(...v);if(l<1e-12)continue;const ratio=n/l,dot=u.reduce((s,x,k)=>s+x*v[k],0)/(l*n);assert.ok(dot>.84&&ratio>.69&&ratio<1.39);minDot=Math.min(minDot,dot);minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);faces++;}
 const ref=ids.map(i=>q.slice(i*3,i*3+3));
 for(const pitch of [-.17,0,.17])for(const yaw of [-.17,0,.17])for(const roll of [-.17,0,.17]){
  const top=ref.map(([x,y,z])=>{const p=[x,y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)],q=[p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw),p[1],-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw)];return [q[0]*Math.cos(roll)-q[1]*Math.sin(roll),.84+q[0]*Math.sin(roll)+q[1]*Math.cos(roll),q[2]];});
  const b=neckBridge(ref,top);assert.ok(b);
  for(let i=0;i<top.length;i++)assert.ok(top[i].every((v,k)=>Math.abs(v-b.positions[(b.steps*(b.count+1)+i)*3+k])<1e-12));
  for(let i=0;i<b.indices.length;i+=3){const area=Math.hypot(...cross(b.positions,b.indices.slice(i,i+3)))/2;assert.ok(area>1e-8);minBridgeArea=Math.min(minBridgeArea,area);bridgeFaces++;}
 }
}
assert.equal(bridgeFaces,59616);console.log({faces,changed,minDot,minRatio,maxRatio,maxMove,bridgeFaces,minBridgeArea});
