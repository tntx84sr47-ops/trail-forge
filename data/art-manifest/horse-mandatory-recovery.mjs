// M33-A experimental mandatory recovery composition. No approximate cutoff. Immutable rig and frame inputs.
import {createHoofContactReference} from './horse-stance-contact.mjs';
import {createIntegrated} from './horse-integrated-pose.mjs';
import {createHeightMemoHorseTrunkSolver} from './horse-height-memo-trunk.mjs';
import {createExactIKCache} from './horse-exact-ik-cache.mjs';
import {createPreparedSwingRecovery} from './horse-prepared-swing-recovery.mjs';
function createMandatoryHorseRecovery(legs,makeContact,makeBase,makeMemo,makeCache,makePrepared){
 const contact=makeContact(),memo=makeMemo(legs),cache=makeCache(memo),recovery=makePrepared(makeBase,contact,cache,legs);
 let frames=0,peakCalls=0,peakLegAttempts=0;
 function solve(frame,options){const before=memo.stats();cache.begin();memo.begin();const result=recovery.solve(frame,options);const after=memo.stats();frames++;peakCalls=Math.max(peakCalls,after.calls-before.calls);peakLegAttempts=Math.max(peakLegAttempts,after.legAttempts-before.legAttempts);return result;}
 function stats(){return {frames,peakCalls,peakLegAttempts,recovery:recovery.stats(),memo:memo.stats(),cache:cache.stats()};}
 return {solve,stats};
}
export const createOptimizedMandatoryHorseRecovery=legs=>createMandatoryHorseRecovery(legs,createHoofContactReference,createIntegrated,createHeightMemoHorseTrunkSolver,createExactIKCache,createPreparedSwingRecovery);
