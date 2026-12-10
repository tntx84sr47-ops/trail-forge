import assert from 'node:assert/strict';
import {garmentConstruction,constructionVertex} from '../src/render/gfx/hero-garment-construction.mjs';
let states=0,maxRaise=0,maxY=0;
for(const [part,lo,hi] of [['torso',-.105,.65],['arm',-.566,.086],['leg',-.785,.065],['pelvis',-.16,.112]])for(let i=0;i<=120;i++)for(let j=0;j<72;j++)for(const r of [.04,.08,.13,.22]){
 const a=j/72*Math.PI*2,x=r*Math.cos(a),z=r*Math.sin(a),y=lo+(hi-lo)*i/120,s=garmentConstruction(part,x,y,z),v=constructionVertex(part,x,y,z);
 assert.ok(v.position.every(Number.isFinite));assert.ok(v.shade>=.52&&v.shade<=1.055);assert.ok(s.raise>=0&&s.raise<=.009);
 maxRaise=Math.max(maxRaise,Math.hypot(v.position[0]-x,v.position[2]-z));maxY=Math.max(maxY,Math.abs(v.position[1]-y));states++;
}
assert.equal(states,139392);assert.equal(maxY,0);assert.ok(maxRaise<=.0090000001);
assert.deepEqual(constructionVertex('torso',0,0,0).position,[0,0,0]);
console.log({states,maxRaise,maxY});
