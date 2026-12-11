// Offline composition policy for previously measured post-FK helpers.
// Unknown/missing sockets fail closed; never fade gait residue into an occupied hand.
export function exclusiveGaitGate(gate,right,left){
  if(!right||!left||right.children.length||left.children.length)return {active:false,mayFade:false};
  return gate;
}
