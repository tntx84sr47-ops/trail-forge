import assert from 'node:assert/strict';
import {makeIdleState,idleStep} from '../src/render/gfx/hero-idle-life.mjs';
let states=0,eligible=0,excluded=0,maxAxis=0,maxRow=0,maxTransition=0,maxStep=0;
const samples=[];
for(const dt of [1/120,1/60,1/30,.1]){
 const state=makeIdleState();let prev=null;
 for(let i=0;i<Math.round(180/dt);i++){
  const t=i*dt,phase=Math.floor(t/10)%6,anim=['idle','walk','idle','craft','idle','idle'][phase],speed=phase===1?1.6:0,contact=phase===4;
  const s=idleStep(state,dt,anim,speed,contact,.5+.5*Math.sin(t*1.4));
  assert.ok(s.rows.flat().every(Number.isFinite)&&s.gate>=0&&s.gate<=1);
  if(s.eligible)eligible++;else{excluded++;assert.ok(s.rows.flat().every(v=>v===0)&&s.gate===0);}
  maxAxis=Math.max(maxAxis,...s.rows.flat().map(Math.abs));maxRow=Math.max(maxRow,...s.rows.map(v=>Math.hypot(...v)));
  if(prev){const d=Math.max(...s.rows.flat().map((v,k)=>Math.abs(v-prev.rows.flat()[k])));if(prev.eligible&&s.eligible)maxStep=Math.max(maxStep,d);else maxTransition=Math.max(maxTransition,d);}
  prev=s;states++;
 }
 const a=makeIdleState();let s;for(let i=0;i<Math.round(6/dt);i++)s=idleStep(a,dt,'idle',0,false,.5);samples.push(s.rows.flat());
}
const spread=Math.max(...samples.slice(1).flatMap(a=>a.map((x,i)=>Math.abs(x-samples[0][i]))));
assert.equal(states,39600);assert.equal(eligible,19800);assert.equal(excluded,19800);
assert.ok(maxAxis<.023&&maxRow<.025&&maxStep<.003&&maxTransition<.018&&spread<1e-8);
assert.equal(idleStep(makeIdleState(),NaN,'idle',NaN,false,NaN).eligible,false);
console.log({states,eligible,excluded,maxAxis,maxRow,maxStep,maxTransition,spread});
