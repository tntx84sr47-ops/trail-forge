// M3s: measure local corner topology, not an anatomical rim certification.
export function cornerTopology(head,top,edges,witnesses,{threshold=3}={}){
 const anchors=new Set(top.anchors.map(x=>x.i)),selected=witnesses.filter(x=>x.ratio>threshold),seed=new Set(selected.flatMap(x=>[x.i,x.k])),out=[];
 for(const sign of [-1,1]){
 const vv=[...seed].filter(i=>Math.sign(top.p[i][0])===sign),set=new Set(vv),one=new Set(vv.flatMap(i=>[i,...top.adj[i]])),internal=edges.filter(([i,j])=>set.has(i)&&set.has(j)),cross=edges.filter(([i,j])=>set.has(i)!==set.has(j)),faces=[];
 for(let k=0;k<head.ix.length;k+=3){const ids=head.ix.slice(k,k+3).map(i=>top.ids[i]);if(ids.some(i=>set.has(i)))faces.push(k/3);}
 out.push({sign,vertices:vv.length,oneRing:one.size,internalEdges:internal.length,boundaryEdges:cross.length,faces:faces.length,anchors:vv.filter(i=>anchors.has(i)).length,shortEdges:selected.filter(x=>set.has(x.i)&&set.has(x.k)&&x.rest<.001).length});
 }
 return {selected:selected.length,sides:out};
}
