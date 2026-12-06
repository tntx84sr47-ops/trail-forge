// Run with Node 22+: node --experimental-strip-types client/src/labs/maturation-contract.mjs
// Isolated visual-math contract only; this does not test rendering or multiplayer.
import assert from 'node:assert/strict';
import * as m from '../render/gfx/maturation.ts';
const v=(l,e)=>m.maturationVisual(l,'new-life-teen',25,e);
let n=0;const check=(cond)=>{assert.ok(cond);n++};
for(let l=1;l<=10000;l++){
 check(m.formatCharacterLevel(l)===(l===42?'42.0':String(l)));
 check(Number.isFinite(v(l).age));
 if(l<42){check(v(l).height<1);check(v(l+1).height>v(l).height)}
 else check(v(l).height===1);
}
for(const e of [142,300,1000,10000]){
 check(v(e-100,e).height===1);
 check(v(e,e).height===v(1,e).height);
 check(v(e,e).age===80);
 check(v(e+100,e).height===.89);
 for(let l=e-99;l<=e;l++){check(v(l,e).height<v(l-1,e).height);check(v(l,e).age>=v(l-1,e).age)}
}
for(const l of [1,42,1000,10000]){
 check(m.maturationVisual(l,'fixed',9,1000).age===9);
 check(m.maturationVisual(l,'fixed',9,1000).height===1);
 check(m.maturationVisual(l,'new-life-adult',18).height===1);
}
for(const e of [undefined,141,NaN,Infinity,100.5])check(v(9999,e).height===1);
console.log('PASS',n,'assertions');
