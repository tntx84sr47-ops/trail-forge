import assert from 'node:assert/strict';
import {lightPresets,sunDirection,resolveLightPreset} from '../src/render/gfx/hero-light-study.mjs';
let n=0,maxError=0;
for(let a=0;a<=90;a++)for(let z=0;z<360;z+=5){
 const v=sunDirection(a,z);maxError=Math.max(maxError,Math.abs(Math.hypot(...v)-1));assert.ok(v.every(Number.isFinite)&&v[1]>=0);n++;
}
assert.ok(maxError<1e-12);assert.equal(n,6552);
for(const [key,p] of Object.entries(lightPresets)){assert.equal(resolveLightPreset(key),p);assert.ok(p.direct>=0&&p.ambient>=0&&p.altitude>0&&p.altitude<=90);}
assert.equal(resolveLightPreset('invalid'),lightPresets.studio);assert.equal(resolveLightPreset('__proto__'),lightPresets.studio);
assert.ok(lightPresets.overcast.direct<lightPresets.morning.direct&&lightPresets.sunset.altitude<lightPresets.morning.altitude&&lightPresets.noon.altitude>lightPresets.morning.altitude);
console.log({n,maxError,presets:Object.keys(lightPresets)});
