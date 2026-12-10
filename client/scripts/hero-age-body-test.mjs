import assert from 'node:assert/strict';
import {ageBodyWeights,ageBodyWarp} from '../src/render/gfx/hero-age-body.mjs';
let n=0,max=0,minScale=1,maxScale=1,zero=0;
for(const [part,lo,hi] of [['torso',-.105,.65],['arm',-.566,.086],['leg',-.785,.065]])for(const stage of ['child','mature'])for(let i=0;i<=200;i++)for(let j=0;j<36;j++){
 const y=lo+(hi-lo)*i/200,a=j*Math.PI/18,x=.13*Math.cos(a),z=.13*Math.sin(a),p=ageBodyWarp(part,stage,x,y,z),r=Math.hypot(p[0],p[2])/.13,d=Math.hypot(p[0]-x,p[2]-z);
 assert.equal(p[1],y);assert.ok(r>=.879999&&r<=1.075001&&p.every(Number.isFinite));
 if(d===0)zero++;n++;max=Math.max(max,d);minScale=Math.min(minScale,r);maxScale=Math.max(maxScale,r);
}
for(const [part,ys] of [['torso',[.10,.15,.54,.60,.65]],['arm',[-.566,-.30,-.035,.086]],['leg',[-.785,-.40,-.025,.065]]])for(const y of ys)for(const stage of ['child','mature'])assert.deepEqual(ageBodyWarp(part,stage,.1,y,.1),[.1,y,.1]);
let prev=[1,0];for(let i=0;i<=2800;i++){const w=ageBodyWeights(14+i*.01);assert.ok(w[0]<=prev[0]&&w[1]>=prev[1]&&w[0]*w[1]===0&&w.every(x=>x>=0&&x<=1));prev=w;}
assert.deepEqual(ageBodyWeights(14),[1,0]);assert.deepEqual(ageBodyWeights(25),[0,0]);assert.deepEqual(ageBodyWeights(42),[0,1]);assert.deepEqual(ageBodyWeights(NaN),[0,0]);assert.equal(n,43416);
console.log({n,zero,max,minScale,maxScale});
