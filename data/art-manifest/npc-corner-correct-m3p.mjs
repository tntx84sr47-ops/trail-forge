// M3p: localized blink-only depth field at witnessed lateral lid faces.
export function cornerCorrect(head,rows,{depth=.00025,rings=2,outward=.35}={}){
 if(!Number.isFinite(depth)||depth<0||depth>.001||!Number.isInteger(rings)||rings<1||rings>5||!Number.isFinite(outward)||Math.abs(outward)>1)throw Error('invalid corner correction');
 const groups=[],p=[],ids=[],map=new Map(),adj=[];
 for(let i=0;i<head.p.length;i+=3){const q=head.p.slice(i,i+3),key=q.join(',');if(!map.has(key)){map.set(key,p.length);p.push(q);groups.push([]);adj.push(new Set());}const g=map.get(key);groups[g].push(i/3);ids.push(g);}
 for(let i=0;i<head.ix.length;i+=3){const q=head.ix.slice(i,i+3).map(j=>ids[j]);for(let j=0;j<3;j++){adj[q[j]].add(q[(j+1)%3]);adj[q[(j+1)%3]].add(q[j]);}}
 const seeds=new Set(rows.flatMap(row=>row.witnesses.flatMap(w=>w.headFace<0?[]:head.ix.slice(w.headFace*3,w.headFace*3+3).map(j=>ids[j]))));
 // Symmetric pinned hero geometry; mirror seeds even when sampling was asymmetric.
 for(const i of [...seeds]){const q=p[i],m=map.get([-q[0],q[1],q[2]].join(','));if(m===undefined)throw Error('missing mirrored seed');seeds.add(m);}
 const dist=new Map([...seeds].map(g=>[g,0])),queue=[...seeds];for(let i=0;i<queue.length;i++){const g=queue[i],n=dist.get(g);if(n>=rings)continue;for(const j of adj[g])if(!dist.has(j)){dist.set(j,n+1);queue.push(j);}}
 const d=head.d.map(x=>x.slice());let moved=0;for(const [g,n] of dist){if(n>=rings)continue;const sign=Math.sign(p[g][0]),k=sign>0?0:1,f=depth*(1-n/rings)**2;for(const j of groups[g]){d[k][3*j]=Math.fround(d[k][3*j]+sign*outward*f);d[k][3*j+2]=Math.fround(d[k][3*j+2]+f);moved++;}}
 return {head:{...head,d},seedGroups:seeds.size,moved};
}
