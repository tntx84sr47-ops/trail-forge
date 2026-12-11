import assert from 'node:assert/strict';
import { checkReports } from './AGENT07-run-private.mjs';
const specs = [['items-craft-queue.test.ts',8],['items-i7.test.ts',1],['items-e05.test.ts',2]];
function make(base) {
  return {success:!base,testResults:specs.map(([name,n])=>({name:`/private/tests/${name}`,assertionResults:[{fullName:'Existing baseline test',status:'passed'},...Array.from({length:n},(_,i)=>({fullName:`Agent07: ${name} ${i}`,status:base?'failed':'passed',failureMessages:base?['AssertionError: expected 1 to be 2']:[]}))]}))};
}
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('PASS',name)};
test('valid A/B',()=>assert.deepEqual(checkReports(make(true),make(false),1,0),{total:14,newPassed:11,baselineNewFailures:11}));
for(const [name,mutate] of [
  ['missing candidate test', (b,a)=>a.testResults[0].assertionResults.pop()],
  ['unrelated regression', (b,a)=>b.testResults[0].assertionResults[0].status='failed'],
  ['skipped new case', (b,a)=>a.testResults[1].assertionResults[1].status='pending'],
  ['timeout instead of assertion', (b,a)=>b.testResults[1].assertionResults[1].failureMessages=['Error: test timed out']],
  ['no baseline repro for one group', (b,a)=>b.testResults[1].assertionResults[1].status='passed'],
  ['candidate test renamed', (b,a)=>a.testResults[0].assertionResults[1].fullName='Agent07: wrong'],
  ['duplicate candidate suite', (b,a)=>a.testResults[2]=a.testResults[0]],
  ['existing test newly skipped', (b,a)=>a.testResults[2].assertionResults[0].status='skipped'],
  ['false candidate success', (b,a)=>a.success=false],
]) test(name,()=>{const b=make(true),a=make(false);mutate(b,a);assert.throws(()=>checkReports(b,a,1,0));});
test('incorrect process status',()=>assert.throws(()=>checkReports(make(true),make(false),2,0)));
console.log(`${passed}/${passed} fixture checks; not project Vitest`);
