// Run: node data/art-manifest/rider-portable-audit.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMountedPilot} from './rider-portable.mjs';
import {buildMountedTack} from './rider-portable-tack.mjs';
const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const hero=load('./hero-portable-complete-body.gltf'),near=load('./horse-portable-near.gltf'),mid=load('./horse-portable-mid.gltf'),catalog=load('../horse-gear.json');
const bytes=d=>Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
const A=createMountedPilot(near,bytes(near),hero),B=createMountedPilot(mid,bytes(mid),hero);
const names=['Walk','Trot','Canter','Gallop'],dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),eps=1e-8;
const stats={samples:0,transitions:0,maxFoot:0,maxHand:0,maxLoop:0,maxLOD:0,meshChecks:0,maxTriangles:{near:0,mid:0}};
function check(p,q){
 stats.samples++;
 for(let i=0;i<2;i++){const c=p.contacts[i],d=q.contacts[i];
  stats.maxFoot=Math.max(stats.maxFoot,dist(c.foot,c.stirrup));stats.maxHand=Math.max(stats.maxHand,dist(c.hand,c.grip));
  stats.maxLOD=Math.max(stats.maxLOD,dist(c.hand,d.hand),dist(c.foot,d.foot),dist(c.bit,d.bit));
  assert.ok(dist(c.rein[0],c.grip)<eps&&dist(c.rein.at(-1),c.bit)<eps);
  assert.ok(c.rein.flat().every(Number.isFinite));
 }
 for(const n of [...p.heroPose,...p.horsePose]){assert.ok(n.t.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...n.q)-1)<eps);}
}
function comparePose(p,q){let e=0;for(const key of ['heroPose','horsePose'])for(let i=0;i<p[key].length;i++){const a=p[key][i],b=q[key][i];e=Math.max(e,dist(a.t,b.t),Math.min(dist(a.q,b.q),dist(a.q,b.q.map(x=>-x))));}return e;}
function meshCheck(p){
 for(const detail of ['near','mid'])for(const set of ['work','trail','parade']){
  const worn=Object.fromEntries(catalog.gear.filter(x=>x.set===set).map(x=>[x.slot,{id:x.id,cond:1,max:100}]));
  const options={adult:true,tamed:true,detail},mesh=buildMountedTack(p,catalog,worn,options);
  assert.equal(buildMountedTack(p,catalog,worn,{...options,adult:false}).length,0);
  assert.equal(buildMountedTack(p,catalog,worn,{...options,tamed:false}).length,0);
  assert.equal(buildMountedTack(p,catalog,{},options).length,0);
  assert.equal(buildMountedTack(p,catalog,{saddle:{id:'iron_shoes'}},options).length,0);
  let count=0;
  for(const b of mesh){assert.equal(b.positions.length,b.normals.length);assert.ok(b.positions.every(Number.isFinite));assert.ok(b.indices.every(i=>Number.isInteger(i)&&i>=0&&i<b.positions.length/3));assert.equal(b.indices.length%3,0);assert.ok(b.color.every(x=>x>=0&&x<=1));
   for(let i=0;i<b.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(...b.normals.slice(i,i+3))-1)<eps);
   for(let i=0;i<b.indices.length;i+=3){const [a,c,d]=b.indices.slice(i,i+3).map(j=>b.positions.slice(j*3,j*3+3)),u=c.map((x,j)=>x-a[j]),v=d.map((x,j)=>x-a[j]);assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10);}
   count+=b.indices.length/3;
  }
  stats.meshChecks++;stats.maxTriangles[detail]=Math.max(stats.maxTriangles[detail],count);
 }
}
for(const g of names){for(let i=0;i<=120;i++)check(A.pose(g,i/120),B.pose(g,i/120));stats.maxLoop=Math.max(stats.maxLoop,comparePose(A.pose(g,0),A.pose(g,1)));for(const phase of [0,.25,.5,.75])meshCheck(A.pose(g,phase));}
for(let k=0;k<3;k++)for(const [a,b] of [[names[k],names[k+1]],[names[k+1],names[k]]]){
 for(let i=0;i<=60;i++){const t=i/60,u=t*t*(3-2*t);check(A.pose(a,t,b,u,t+.17),B.pose(a,t,b,u,t+.17));stats.transitions++;}
 assert.ok(comparePose(A.pose(a,.12,b,0,.4),A.pose(a,.12))<eps);
 assert.ok(comparePose(A.pose(a,.12,b,1,.4),A.pose(b,.4))<eps);
}
assert.throws(()=>A.pose('missing',0));assert.throws(()=>A.pose('Walk',NaN));assert.throws(()=>A.pose('Walk',0,'Trot',1.1));
assert.ok(Math.max(stats.maxFoot,stats.maxHand,stats.maxLoop,stats.maxLOD)<eps);
assert.ok(stats.maxTriangles.near<=2500&&stats.maxTriangles.mid<=1000);
console.log(JSON.stringify(stats,null,2));
