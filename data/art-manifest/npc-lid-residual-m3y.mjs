// M3y: explicit fit-set witness protection; candidate is experimental, not a shipping morph.
export const residualWitnesses=Object.freeze({self:Object.freeze(['5722:8373','4178:4181']),fold:Object.freeze(['54:60'])});
export const extraFaceSets=Object.freeze([[8373],[4181],[63],[1532],[8373,4181,63],[8373,4181,1532],[8373,4181,63,1532],[8373,63,4178],[8373,63,4179],[8373,63,4178,4179]].map(x=>Object.freeze(x)));
export function residualCandidate(base,source,prior,constrainLid,repairLockedLid,repairFaceMorph,extra=[8373,4181,63]){
 const faces=[...new Set([...prior,...extra])];
 return {faces,head:repairLockedLid(base,constrainLid(base,source,faces),faces,repairFaceMorph)};
}
