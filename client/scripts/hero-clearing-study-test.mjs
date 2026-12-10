import assert from 'node:assert/strict';
import {clearingLayout,clearingGroundColor,clearingCell,trailMask,trailOffset} from '../src/render/gfx/hero-clearing-study.mjs';
let n=0,colors=0,minMask=1;
for(let i=0;i<32;i++){
 const l=clearingLayout(i);assert.deepEqual(l,clearingLayout(i));assert.equal(l.trees.length,18);assert.equal(l.shrubs.length,48);assert.equal(l.stones.length,36);
 for(const [x,z,h,a,v] of l.grass){assert.ok(trailMask(x,z)>=.72&&Math.hypot(x,z)<=8&&h>=.18&&h<=.45&&Number.isFinite(a)&&v>=0&&v<=1);minMask=Math.min(minMask,trailMask(x,z));n++;}
}
for(let x=-12;x<=12;x+=.25)for(let z=-12;z<=12;z+=.25){assert.ok(clearingGroundColor(x,z).every(v=>Number.isFinite(v)&&v>=0&&v<=1));colors++;}
for(let z=-12;z<=12;z+=.25)assert.equal(trailMask(trailOffset(z),z),0);
assert.deepEqual(clearingCell(3.9,-3.9),[0,-0]);assert.deepEqual(clearingCell(4.1,-4.1),[8,-8]);
const l=clearingLayout();console.log({n,colors,minMask,counts:Object.fromEntries(Object.entries(l).map(([k,v])=>[k,v.length]))});
