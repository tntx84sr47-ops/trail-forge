import assert from 'node:assert/strict';
import {foldWeights,jointFold} from '../src/render/gfx/hero-joint-folds.mjs';
let poses=0,points=0,maxMove=0,maxJump=0;
for(let i=-180;i<=180;i++){
 const a=i*Math.PI/180,q=[Math.sin(a/2),0,0,Math.cos(a/2)],w=foldWeights(q),v=foldWeights(q.map(x=>-x));
 assert.deepEqual(w,v);assert.ok(w.every(x=>x>=0&&x<=1));assert.ok(w[0]*w[1]===0);
 if(i>0&&i<180)assert.equal(w[0],0);if(i<0&&i>-180)assert.equal(w[1],0);
 assert.deepEqual(foldWeights([0,Math.sin(a/2),0,Math.cos(a/2)]),[0,0]);poses++;
}
for(const kind of ['arm','leg'])for(const side of [-1,1])for(let i=-150;i<=150;i++)for(let k=0;k<72;k++){
 const j=kind==='arm'?-.30:-.40,span=kind==='arm'?.105:.13,y=j+i/1000,a=k*Math.PI/36,x=.07*Math.cos(a),z=.07*Math.sin(a);
 const p=jointFold(kind,side,x,y,z),d=Math.hypot(p[0]-x,p[2]-z);
 assert.equal(p[1],y);assert.ok(d<=.0065);if(Math.abs(y-j)>=span)assert.equal(d,0);
 maxMove=Math.max(maxMove,d);points++;
}
assert.equal(poses,361);assert.equal(points,86688);console.log({poses,points,maxMove});
