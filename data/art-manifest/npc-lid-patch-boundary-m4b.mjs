// M4b: exact-rest welded patch boundary. Original vertex buffers are not modified.
export function patchBoundary(head,remove){
 const map=new Map(),ids=[],p=[];for(let i=0;i<head.p.length;i+=3){const v=head.p.slice(i,i+3),k=v.join(',');if(!map.has(k)){map.set(k,map.size);p.push(v);}ids.push(map.get(k));}
 const edges=new Map();for(let f=0;f<head.ix.length/3;f++){const a=head.ix.slice(3*f,3*f+3).map(i=>ids[i]);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);edges.get(k).push({f,u,v});}}
 const cut=[],outer=[],bad=[];for(const [k,e] of edges){const r=e.filter(x=>remove.has(x.f)),s=e.filter(x=>!remove.has(x.f));if(r.length&&s.length){if(r.length!==1||s.length!==1)bad.push(k);else cut.push(s[0]);}if(r.length&&e.length===1)outer.push(k);}
 const out=new Map(),incoming=new Map();for(const e of cut){if(!out.has(e.u))out.set(e.u,[]);out.get(e.u).push(e.v);incoming.set(e.v,(incoming.get(e.v)||0)+1);}
 const branches=[...new Set(cut.flatMap(e=>[e.u,e.v]))].filter(i=>(out.get(i)||[]).length!==1||incoming.get(i)!==1);
 const seen=new Set(),loops=[];if(!branches.length)for(const start of out.keys()){if(seen.has(start))continue;const loop=[];let i=start;while(!seen.has(i)){seen.add(i);loop.push(i);i=out.get(i)[0];}if(i!==start)throw Error('open seam');loops.push(loop);}
 const adj=new Map();for(const e of edges.values())if(e.length===2&&e.every(x=>remove.has(x.f))){for(const [a,b] of [[e[0].f,e[1].f],[e[1].f,e[0].f]]){if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);}}let components=0;const visit=new Set();for(const f of remove){if(visit.has(f))continue;components++;const q=[f];visit.add(f);for(let i=0;i<q.length;i++)for(const j of adj.get(q[i])||[])if(!visit.has(j)){visit.add(j);q.push(j);}}
 return {p,ids,cut,outer,bad,branches,loops,components};
}
export function growPatch(head,seed,rings){
 if(!Number.isInteger(rings)||rings<0||rings>8)throw Error('invalid ring count');
 const {ids}=patchBoundary(head,new Set()),byV=new Map();
 for(let f=0;f<head.ix.length/3;f++)for(const v of head.ix.slice(f*3,f*3+3).map(i=>ids[i])){if(!byV.has(v))byV.set(v,new Set());byV.get(v).add(f);}
 let s=new Set(seed);for(let i=0;i<rings;i++)s=new Set([...s,...[...s].flatMap(f=>head.ix.slice(3*f,3*f+3).flatMap(j=>[...byV.get(ids[j])]))]);return s;
}
export function withoutPatch(head,remove){return {...head,ix:head.ix.filter((_,i)=>!remove.has(Math.floor(i/3)))};}
