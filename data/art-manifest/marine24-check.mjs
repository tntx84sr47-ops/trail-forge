import assert from 'node:assert/strict';
import {buildMarine} from './marine16-geometry.mjs';
import {marineOarPose} from './marine16-oar.mjs';
import {marine24Hardware} from './marine24-hardware.mjs';
import {auditMarine24Sweep} from './marine24-sweep.mjs';
import {marine23Smooth} from './marine23-smooth.mjs';
import {marine20Index,marine20Surface} from './marine20-surface.mjs';
let checks=0,frames=0;const check=(v,m)=>{checks++;assert.ok(v,m)},stats=[];
for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const base=buildMarine(kind,lod),m=marine24Hardware(base),n=marine23Smooth(m),b=marine20Index(marine23Smooth(base)),a=marine20Index(n),s=marine20Surface(n);
 check(m.sockets===base.sockets,'same sockets');
 const retained=Object.entries(base.tags).filter(([k])=>!['cleats','rowlocks'].includes(k)).reduce((n,[k,v])=>n+v,0);
 for(const attr of ['positions','normals','colors','uv']){const count=retained*(attr==='uv'?6:9);check(m[attr].slice(0,count).every((v,i)=>v===base[attr][i]),'retained body exact');}
 check(Object.values(m.tags).reduce((s,x)=>s+x,0)===m.positions.length/9,'tag coverage');
 check(a.indices.length===m.positions.length/3&&a.groups.length===b.groups.length,'groups and index');
 check(m.fittings.length===(kind==='ferry'?6:2),'fitting count');
 let at=0;for(const [tag,count] of Object.entries(m.tags)){for(let i=at;i<at+count;i++)check(s.material[i]===Number(tag.endsWith('-iron')),'explicit surface classification');at+=count;}
 for(let i=0;i<m.positions.length;i+=3){check(m.positions.slice(i,i+3).every(Number.isFinite),'finite');check(Math.abs(Math.hypot(...m.normals.slice(i,i+3))-1)<1e-8,'normal');}
 let min=Infinity,maxAxial=0;
 for(const side of [-1,1])for(const effort of [0,.25,.5,.75,1])for(let i=0;i<=240;i++){const q=auditMarine24Sweep(m,marineOarPose({kind,side,effort,phase:i/240}));frames++;check(q.ok,'socket/shaft clearance');min=Math.min(min,q.clearance);maxAxial=Math.max(maxAxial,q.axial);}
 stats.push({kind,lod,old:base.positions.length/9,triangles:m.positions.length/9,before:b.bytes,after:a.bytes,min,maxAxial,groups:a.groups.length});
}
console.log('MARINE-24 PASS',checks,frames,stats);
