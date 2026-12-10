import assert from 'node:assert/strict';
import {digitPose,handSurface,handAgeWidth} from '../src/render/gfx/hero-hand-study.mjs';
import {leatherSample,leatherMaps,bootShaftAge} from '../src/render/gfx/hero-leather-study.mjs';
import {trouserAgePoint} from '../src/render/gfx/hero-trouser-age.mjs';
let poses=0,points=0,maxRelief=0,ageStates=0,maxPeriodic=0,maxNormalError=0;
for(let i=0;i<5;i++)for(let j=0;j<=100;j++)for(const speed of [0,1,3.4,6]){
 const a=digitPose(i,1,j/100,speed),b=digitPose(i,-1,j/100,speed);
 for(let k=0;k<3;k++){assert.ok(a[k].every(Number.isFinite)&&Math.abs(a[k][0])<1.5);assert.equal(a[k][0],b[k][0]);assert.ok(Math.abs(a[k][1]+b[k][1])<1e-12&&Math.abs(a[k][2]+b[k][2])<1e-12);}
 poses++;
}
for(const d of [null,{x:.025,z:0,y:-.052,length:.064,width:.010},{x:-.033,z:.013,y:-.022,length:.048,width:.014}]){
 for(let i=0;i<=80;i++)for(let j=0;j<48;j++){
  const a=j*Math.PI/24,y=d?d.y-d.length*i/80:.018-.083*i/80,r=d?d.width:.033,x=(d?.x??0)+r*Math.cos(a),z=(d?.z??0)+r*Math.sin(a),p=handSurface([x,y,z],d),delta=Math.hypot(p.position[0]-x,p.position[2]-z);
  assert.equal(p.position[1],y);assert.ok(delta<.002&&p.nail>=0&&p.nail<=1&&p.tone.every(v=>v>.8&&v<1.1));maxRelief=Math.max(maxRelief,delta);points++;
 }
}
for(let i=0;i<=280;i++)for(let j=0;j<=200;j++){
 const a=14+i/10,y=-.15+j*.006,hw=handAgeWidth(a,y),bw=bootShaftAge(a,y),p=trouserAgePoint(a,.17,y,.06);
 assert.ok(hw>=.935-1e-12&&hw<=1.025+1e-12&&bw>=.955-1e-12&&bw<=1.025+1e-12);assert.equal(p[1],y);
 if(y>=.006)assert.equal(hw,1);if(y<=.105)assert.equal(bw,1);
 if(y<=.28||y>=.78||y>=.45&&y<=.57)assert.ok(Math.abs(p[0]-.17)<1e-12&&p[2]===.06);ageStates++;
}
for(let i=0;i<=32;i++)for(let j=0;j<=32;j++){
 const a=leatherSample(i/32,j/32),b=leatherSample(i/32+1,j/32-1);for(const k of ['height','tone','rough'])maxPeriodic=Math.max(maxPeriodic,Math.abs(a[k]-b[k]));
}
assert.ok(maxPeriodic<1e-12);
const m=leatherMaps(128);for(let i=0;i<m.normal.length;i+=4){const n=[0,1,2].map(c=>m.normal[i+c]/255*2-1);maxNormalError=Math.max(maxNormalError,Math.abs(Math.hypot(...n)-1));assert.ok(m.roughness[i]>=165&&m.roughness[i]<=235);}
assert.ok(maxNormalError<.008);console.log({poses,points,ageStates,maxRelief,maxPeriodic,maxNormalError,textureBytes:m.albedo.length+m.normal.length+m.roughness.length});
