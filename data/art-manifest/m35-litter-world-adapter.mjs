// Diagnostic bridge; rejects unaccepted placements.
export function worldAnchor(anchor,fit){if(!fit?.accepted)throw Error("unaccepted terrain placement");if(!fit.position||!fit.basis)throw Error("missing fit transform");return {...anchor,x:fit.position[0],z:fit.position[2],worldTransform:{position:[...fit.position],basis:fit.basis.map(a=>[...a])}}}
