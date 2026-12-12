// OFFLINE ONLY. Correct legacy two-link target using actual rest offsets.
// Preserve the baseline combined foot rotation; use baseline knee bend plane.
export class RestLegReview {
  constructor(T){this.T=T;this.v=Array.from({length:9},()=>new T.Vector3());this.q=Array.from({length:6},()=>new T.Quaternion());}
  solve(leg,target){
    const {hip,knee,foot}=leg;
    if(!hip?.parent||knee?.parent!==hip||foot?.parent!==knee)return null;
    const A=knee.position.length(),B=foot.position.length();
    const [dir,pole,upper,lower,goal,tmp,desiredLower,from,to]=this.v;
    const [oldFoot,delta,hipInv,kneeInv,newHip,newKnee]=this.q;
    dir.copy(target);hip.parent.worldToLocal(dir);dir.sub(hip.position);
    const raw=dir.length();if(!Number.isFinite(A+B+raw)||A<.1||B<.1||raw<.001)return null;
    const d=Math.max(Math.abs(A-B)+.005,Math.min(A+B-.001,raw));dir.multiplyScalar(1/raw);
    oldFoot.copy(hip.quaternion).multiply(knee.quaternion).multiply(foot.quaternion);
    upper.copy(knee.position).applyQuaternion(hip.quaternion);
    pole.copy(upper).addScaledVector(dir,-upper.dot(dir));
    if(pole.lengthSq()<1e-10){pole.set(0,0,1).addScaledVector(dir,-dir.z);if(pole.lengthSq()<1e-10)return null;}
    pole.normalize();const along=(A*A-B*B+d*d)/(2*d);
    goal.copy(dir).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,A*A-along*along)));
    from.copy(upper).normalize();to.copy(goal).normalize();newHip.copy(hip.quaternion).premultiply(delta.setFromUnitVectors(from,to));
    hipInv.copy(newHip).invert();desiredLower.copy(dir).multiplyScalar(d).sub(goal).applyQuaternion(hipInv).normalize();
    lower.copy(foot.position).applyQuaternion(knee.quaternion).normalize();newKnee.copy(knee.quaternion).premultiply(delta.setFromUnitVectors(lower,desiredLower));
    const hipChange=hip.quaternion.angleTo(newHip),kneeChange=knee.quaternion.angleTo(newKnee);
    hip.quaternion.copy(newHip);knee.quaternion.copy(newKnee);
    foot.quaternion.copy(kneeInv.copy(newKnee).invert()).multiply(hipInv).multiply(oldFoot);
    return {clamped:Math.abs(raw-d)>1e-6,hipChange,kneeChange};
  }
}
