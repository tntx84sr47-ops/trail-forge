import assert from 'node:assert/strict';
import {labPixelRatio,frozenFrameKey,shouldRender,summarizeFrameTimes} from '../src/render/gfx/hero-lab-runtime.mjs';
let profiles=0,cacheStates=0;
for(let i=0;i<=400;i++)for(const p of ['economy','balanced','native']){const d=i/100;assert.equal(labPixelRatio(d,p),Math.min(Math.max(1,d),{economy:1,balanced:2,native:3}[p]));profiles++;}
const base={width:844,height:390,ratio:2,angle:.18,kind:'combined',atlas:'ready',view:0,lighting:'studio'};
let last=null,draws=0;
for(let i=0;i<18000;i++){const key=frozenFrameKey({...base,angle:base.angle+Math.floor(i/3000)*Math.PI/6});if(shouldRender(true,key,last))draws++;last=key;cacheStates++;}
const key=frozenFrameKey(base);
for(const [k,v] of Object.entries({width:845,height:391,ratio:1,angle:1,kind:'hair',atlas:'loading',view:1,lighting:'warm',assetRevision:1})){assert.ok(shouldRender(true,frozenFrameKey({...base,[k]:v}),key));cacheStates++;}
assert.equal(draws,6);assert.ok(shouldRender(false,key,key));
assert.deepEqual(summarizeFrameTimes([16,17,18,100,NaN,-1,0]),{count:4,median:17,p95:100,fps:1000/(151/4)});
assert.equal(summarizeFrameTimes([]),null);assert.equal(labPixelRatio(NaN,'native'),1);
console.log({profiles,cacheStates,draws});
