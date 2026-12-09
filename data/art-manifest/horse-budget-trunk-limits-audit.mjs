// Synthetic optional search cap and reset tests.
import {createBudgetHorseTrunkSolver} from './horse-budget-trunk.mjs';
function auditBudget(make){
 const ids=['FL','FR','HL','HR'],legs=ids.map((id,i)=>({id,hip:[i<2?.55:-.55,1.03,i%2?-.19:.19],u:.48,l:.43,sole:[.0237,-.10,0]})),feet=Object.fromEntries(legs.map(l=>[l.id,{center:[l.hip[0],.05,l.hip[2]],normal:[0,1,0]}]));const assert=(v,m)=>{if(!v)throw Error(m);};let tests=0;
 for(const maxCalls of [1,2,8])for(const maxLegAttempts of [1,2,4,16]){const b=make(legs,{maxCalls,maxLegAttempts});for(let f=0;f<3;f++){b.begin();for(let i=0;i<20;i++)b.solve(feet,0,{rootPreferenceY:i/100});const s=b.stats();assert(s.peakCalls<=maxCalls&&s.peakLegs<=maxLegAttempts&&s.framesLimited===f+1,'budget bound or reset');tests++;}}
 for(const cfg of [{maxCalls:0},{maxCalls:1.5},{maxLegAttempts:NaN},{maxLegAttempts:-1}]){let caught=false;try{make(legs,cfg)}catch(e){caught=e.message==='invalid budget';}assert(caught,'bad config');tests++;}
 return {tests};
}
console.log(JSON.stringify(auditBudget(createBudgetHorseTrunkSolver)));
