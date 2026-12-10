// Experimental marginal benefit/cost planner; offline only.
export function planLitterUtility(anchors,camera,{cap=6000,ground=128,previous=null,hysteresis=.15}={}){
 if(![camera.x,camera.y,camera.z,hysteresis].every(Number.isFinite)||camera.y<0||!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||hysteresis<0||hysteresis>=.5)throw Error("invalid policy");
 const radii={leaf:[.40,.95],stone:[.48,1.1],twig:[.48,1.05],needle:[.48,1.1]},weights={leaf:1.1,stone:1.3,twig:1.2,needle:.8};
 const states=anchors.map(a=>{const prev=previous?.[a.id];if(prev!==undefined&&![0,1,2].includes(prev))throw Error("invalid previous");const d=Math.max(.001,Math.hypot(camera.x-a.x,camera.y-(.018*a.x+.012*a.z),camera.z-a.z)/a.scale);let target=2;if(!a.fixed){const [near,mid]=radii[a.kind];if(d<=mid*(prev<=1?1+hysteresis:1-hysteresis))target=1;if(target===1&&d<=near*(prev===0?1+hysteresis:1-hysteresis))target=0}return {a,d,target,lod:2,prev}});
 let triangles=ground+states.reduce((s,q)=>s+q.a.cost[2],0);if(triangles>cap)throw Error("cap below mandatory coarse geometry");
 const requested=ground+states.reduce((s,q)=>s+q.a.cost[q.target],0);
 // Two-stage prerequisite-aware upgrades: score per additional triangle.
 // Candidate can advance one level or jump straight to eligible fine detail.
 const candidates=[];
 function candidate(q,l){const delta=q.a.cost[l]-q.a.cost[q.lod];if(delta<=0)return;
 const gain=[2.4,1,0][l]-[2.4,1,0][q.lod];
 const score=gain*weights[q.a.kind]*(q.prev<=l?1+2*hysteresis:1)/(q.d*delta);
 candidates.push({q,l,from:q.lod,delta,score})}
 for(const q of states)if(!q.a.fixed){if(q.target<=1)candidate(q,1);if(q.target===0)candidate(q,0)}
 while(candidates.length){candidates.sort((a,b)=>b.score-a.score||a.q.a.id-b.q.a.id||a.l-b.l);
 const c=candidates.shift(),{q,l,from,delta}=c;if(q.lod!==from||triangles+delta>cap)continue;
 q.lod=l;triangles+=delta;if(l===1&&q.target===0)candidate(q,0)}
 const lods=Object.fromEntries(states.map(q=>[q.a.id,q.lod])),counts=[0,0,0],byKind={};for(const q of states){counts[q.lod]++;const v=byKind[q.a.kind]??={counts:[0,0,0],triangles:0};v.counts[q.lod]++;v.triangles+=q.a.cost[q.lod]}
 return {lods,triangles,requested,counts,byKind,deferred:states.filter(q=>q.lod>q.target).length,changes:previous?states.filter(q=>previous[q.a.id]!==undefined&&q.lod!==previous[q.a.id]).length:0};
}

