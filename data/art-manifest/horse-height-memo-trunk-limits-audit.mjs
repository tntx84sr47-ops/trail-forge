// Synthetic differential guard tests; not an anatomical validation.
import {createHorseTrunkSolver} from './horse-trunk-contact.mjs';
import {createHeightMemoHorseTrunkSolver} from './horse-height-memo-trunk.mjs';
function auditPreparedLimits(makeBase,makePrepared){
 const ids=['FL','FR','HL','HR'],legs=ids.map((id,i)=>({id,hip:[i<2?.55:-.55,1.03,i%2?-.19:.19],u:.48,l:.43,sole:[.0237,-.10,0]})),base=makeBase(legs),prepared=makePrepared(legs);let cases=0,accepted=0,rejected=0,thrown=0;
 function check(feet,y,opts){let a,b;try{a=base.solve(feet,y,opts)}catch(e){a={throws:e.message}}try{b=prepared.solve(feet,y,opts)}catch(e){b={throws:e.message}}if(JSON.stringify(a)!==JSON.stringify(b))throw Error('prepared limit mismatch '+JSON.stringify({feet,y,opts,a,b}));cases++;if(a.throws)thrown++;else if(a.ok)accepted++;else rejected++;}
 for(const slope of [-.3,-.18,0,.18,.3])for(const reach of [-.15,0,.15]){prepared.begin();const feet=Object.fromEntries(legs.map((l,i)=>[l.id,{center:[l.hip[0]+reach*(i%2?1:-1),slope*l.hip[0],l.hip[2]],normal:[-slope,1,0]}]));for(const maxKneeDeg of [95,115,130])for(const maxCorrection of [.12,.28])for(const maxTiltDeg of [0,10,20])for(const rootPreferenceY of [-.1,0,.1])check(feet,0,{maxKneeDeg,maxCorrection,maxTiltDeg,rootPreferenceY});check(feet,0,{pivot:[.05,1.2,0]});check(feet,0,{maxSlopeDeg:2});check(feet,0,{maxHipDeg:15});check(feet,0,{maxAnkleDeg:25});check(feet,0,{maxTiltDeg:null});check(feet,0,{rootPreferenceY:NaN});check({...feet,FR:{center:[0,NaN,0],normal:[0,1,0]}},0,{});check({...feet,FL:{...feet.FL,normal:[1,0,0]},FR:{center:[0,NaN,0],normal:[0,1,0]}},0,{});}
 return {cases,accepted,rejected,thrown,metrics:prepared.stats()};
}
console.log(JSON.stringify(auditPreparedLimits(createHorseTrunkSolver,createHeightMemoHorseTrunkSolver),null,2));
