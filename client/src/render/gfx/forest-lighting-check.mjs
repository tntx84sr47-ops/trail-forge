import assert from 'node:assert/strict';
import {foliageOptics,leafLight,crownPath,canopyVisibility,aerialPerspective,foliageDetail} from './forest-lighting-optics.mjs';
import {forestScene,forestComparisonSVG} from './forest-lighting-study.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
for(const kind of Object.keys(foliageOptics))for(let i=0;i<360;i++)for(const wetness of [0,1]){
 const a=i*Math.PI/180,normal=[Math.sin(a),Math.cos(a),0],o={kind,normal,light:[0,1,0],albedo:[.25,.5,.14],wetness};
 const q=leafLight(o),dark=leafLight({...o,shadowVisibility:0}),thick=leafLight({...o,thickness:2});
 check(q.total.every(x=>Number.isFinite(x)&&x>=0&&x<=1),'bounded direct');
 check(dark.total.every(x=>x===0),'no transmission in renderer shadow');
 check(q.transmitted.every((x,j)=>x+1e-12>=thick.transmitted[j]),'thickness attenuation');
}
const crown={center:[0,5,0],radii:[2,2,2],density:1};
check(Math.abs(crownPath([0,0,0],[0,1,0],crown)-4)<1e-10,'diameter');
check(crownPath([3,0,0],[0,1,0],crown)===0,'outside');
check(crownPath([0,5,0],[0,1,0],crown)===2,'inside');
check(crownPath([0,8,0],[0,1,0],crown)===0,'behind');
const open=canopyVisibility([0,0,0],[0,1,0],[]),shade=canopyVisibility([0,0,0],[0,1,0],[crown]);
check(open.direct===1&&open.indirect===1,'open sky');
check(shade.direct<shade.indirect&&shade.indirect<1,'soft indirect');
check(canopyVisibility([0,0,0],[0,-1,0],[crown]).direct===0,'night');
let prev=0;for(let d=0;d<=200;d++){const v=aerialPerspective(d,2,2);check(v>=prev&&v<=.88,'distance monotonic');prev=v;}
check(aerialPerspective(40,20,20)<aerialPerspective(40,0,0),'height attenuation');
check(Math.abs(aerialPerspective(40,2,10)-aerialPerspective(40,10,2))<1e-10,'path reversal');
for(const tier of ['low','medium','high','ultra']){let p=1;for(let d=0;d<=100;d++){const x=foliageDetail(d,tier);check(x>=0&&x<=p,'monotonic LOD');p=x;}}
const scene=forestScene(),svg=forestComparisonSVG();check(scene.crowns.length>50&&scene.branches.length>50,'authored tree recipes');
check(svg.includes('BEFORE')&&svg.includes('AFTER')&&!svg.includes('NaN')&&!svg.includes('Infinity'),'paired valid coordinates');
console.log(JSON.stringify({suite:'M3.7 forest lighting',checks,status:'PASS',crowns:scene.crowns.length,branches:scene.branches.length,svgBytes:svg.length}));
