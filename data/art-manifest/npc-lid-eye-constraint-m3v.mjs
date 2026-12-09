// M3v: restore the original blink deltas on welded vertices of witnessed eye-contact faces.
export function constrainLid(base,candidate,faces,{rings=0,retain=0}={}){
 if(!Number.isInteger(rings)||rings<0||rings>4||!Number.isFinite(retain)||retain<0||retain>1||faces.some(f=>!Number.isInteger(f)||f<0||f>=base.ix.length/3))throw Error('invalid constraint');
 const groups=new Map(),ids=[],adj=[];for(let i=0;i<base.p.length/3;i++){const key=base.p.slice(i*3,i*3+3).join(',');if(!groups.has(key)){groups.set(key,groups.size);adj.push(new Set());}ids.push(groups.get(key));}
 for(let i=0;i<base.ix.length;i+=3){const t=base.ix.slice(i,i+3).map(v=>ids[v]);for(let j=0;j<3;j++){adj[t[j]].add(t[(j+1)%3]);adj[t[(j+1)%3]].add(t[j]);}}
 let locked=new Set(faces.flatMap(i=>base.ix.slice(i*3,i*3+3).map(v=>ids[v])));for(let j=0;j<rings;j++)locked=new Set([...locked,...[...locked].flatMap(v=>[...adj[v]])]);
 return {...base,d:base.d.map((d,k)=>k===2?d.slice():d.map((v,i)=>locked.has(ids[Math.floor(i/3)])?v+retain*(candidate.d[k][i]-v):candidate.d[k][i]))};
}
export function newEyeFaces(base,candidate,eyes,weights,surfacePairs){
 const faces=new Set();
 for(const w of weights)for(const e of eyes){const a=surfacePairs(base,e,w).pairs,b=surfacePairs(candidate,e,w).pairs;for(const k of b)if(!a.has(k))faces.add(+k.split(':')[0]);}
 return [...faces].sort((a,b)=>a-b);
}
