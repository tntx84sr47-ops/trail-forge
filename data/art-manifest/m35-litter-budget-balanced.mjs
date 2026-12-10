// Experimental reserve policy; not a production replacement.
export function planLitterBalanced(anchors,camera,{cap=6000,ground=128,previous=null,hysteresis=.15}={}){
 if(![camera.x,camera.y,camera.z,hysteresis].every(Number.isFinite)||camera.y<0||!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||hysteresis<0||hysteresis>=.5)throw Error("invalid policy");
 const radii={leaf:[.40,.95],stone:[.48,1.1],twig:[.48,1.05],needle:[.48,1.1]},weights={leaf:1.1,stone:1.3,twig:1.2,needle:.8};
 const states=anchors.map(a=>{const prev=previous?.[a.id];if(prev!==undefined&&![0,1,2].includes(prev))throw Error("invalid previous");const d=Math.max(.001,Math.hypot(camera.x-a.x,camera.y-(.018*a.x+.012*a.z),camera.z-a.z)/a.scale);let target=2;if(!a.fixed){const [near,mid]=radii[a.kind];if(d<=mid*(prev<=1?1+hysteresis:1-hysteresis))target=1;if(target===1&&d<=near*(prev===0?1+hysteresis:1-hysteresis))target=0}return {a,d,target,lod:2,prev}});
 let triangles=ground+states.reduce((s,q)=>s+q.a.cost[2],0);if(triangles>cap)throw Error("cap below mandatory coarse geometry");
 const requested=ground+states.reduce((s,q)=>s+q.a.cost[q.target],0);
 // Reserve part of the available upgrades for finest detail. Unused reserve is reclaimed.
 const start=triangles,midCap=start+Math.floor((cap-start)*.65);
 for(let level=1;level>=0;level--){
 const candidates=states.filter(q=>!q.a.fixed&&q.target<=level&&q.lod===level+1).map(q=>({q,delta:q.a.cost[level]-q.a.cost[level+1],score:weights[q.a.kind]*(q.prev<=level?1+2*hysteresis:1)/(q.d*(level===0?1.25:1))}));
 candidates.sort((a,b)=>b.score-a.score||a.q.a.id-b.q.a.id);
 for(const {q,delta} of candidates)if(triangles+delta<=(level===1?midCap:cap)){q.lod=level;triangles+=delta}
 }
 // Spend remaining budget on best unfulfilled eligible mid upgrades.
 for(const q of states.filter(q=>!q.a.fixed&&q.target<=1&&q.lod===2).sort((a,b)=>weights[b.a.kind]*(b.prev<=1?1+2*hysteresis:1)/b.d-weights[a.a.kind]*(a.prev<=1?1+2*hysteresis:1)/a.d||a.a.id-b.a.id)){
 const delta=q.a.cost[1]-q.a.cost[2];if(triangles+delta<=cap){q.lod=1;triangles+=delta}
 }
 const lods=Object.fromEntries(states.map(q=>[q.a.id,q.lod])),counts=[0,0,0],byKind={};for(const q of states){counts[q.lod]++;const v=byKind[q.a.kind]??={counts:[0,0,0],triangles:0};v.counts[q.lod]++;v.triangles+=q.a.cost[q.lod]}
 return {lods,triangles,requested,counts,byKind,deferred:states.filter(q=>q.lod>q.target).length,changes:previous?states.filter(q=>previous[q.a.id]!==undefined&&q.lod!==previous[q.a.id]).length:0};
}

