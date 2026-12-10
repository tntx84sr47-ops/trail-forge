/** Explicit cumulative review contract. Baseline and candidate never depend
 * on the user's preview toggles. Experimental layers remain review-only. */
export function cumulativePlan(kind,on){
 const experimental=kind==='fullCandidate',enabled=!!on;
 return {baseLayers:enabled,neckShape:experimental&&enabled,clavicle:experimental&&enabled,posture:experimental&&enabled,connectedHands:experimental&&enabled,continuousTrousers:experimental&&enabled,dualQuaternion:experimental&&enabled};
}
export function candidateStatus(plan,metrics){
 const expected=plan.continuousTrousers;
 return {continuous:metrics.trousers.visible===expected,handTopology:metrics.hands.length===2&&metrics.hands.every(h=>h.connected===plan.connectedHands),deformation:metrics.dqs.correction===plan.dualQuaternion&&(!plan.dualQuaternion||metrics.dqs.rigid&&metrics.dqs.ankleFit&&metrics.dqs.bones===7),neck:plan.neckShape?metrics.neck.strength>0:metrics.neck.strength===0,clavicle:metrics.clavicle.enabled===plan.clavicle,posture:metrics.posture.enabled===plan.posture};
}
