import assert from 'node:assert/strict';
import {cumulativePlan,candidateStatus} from '../src/render/gfx/hero-cumulative-plan.mjs';
let states=0,valid=0;
for(const kind of ['combined','fullCandidate'])for(const on of [false,true]){
 const p=cumulativePlan(kind,on),experimental=kind==='fullCandidate'&&on;
 assert.equal(p.baseLayers,on);for(const k of ['neckShape','clavicle','posture','connectedHands','continuousTrousers','dualQuaternion'])assert.equal(p[k],experimental);
 for(const trousers of [false,true])for(const hands of [false,true])for(const correction of [false,true])for(const rigid of [false,true])for(const ankleFit of [false,true])for(const bones of [5,7])for(const neck of [0,.4])for(const clavicle of [false,true])for(const posture of [false,true]){
  const metrics={trousers:{visible:trousers},hands:[{connected:hands},{connected:hands}],dqs:{correction,rigid,ankleFit,bones},neck:{strength:neck},clavicle:{enabled:clavicle},posture:{enabled:posture}};
  const want=trousers===experimental&&hands===experimental&&correction===experimental&&(!experimental||rigid&&ankleFit&&bones===7)&&(neck>0)===experimental&&clavicle===experimental&&posture===experimental;
  const got=Object.values(candidateStatus(p,metrics)).every(Boolean);assert.equal(got,want);states++;if(got)valid++;
 }
}
assert.equal(states,2048);assert.equal(valid,25);console.log({states,valid});
