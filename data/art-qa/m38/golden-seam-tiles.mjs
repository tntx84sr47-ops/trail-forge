// M3.8 offline seam-safe tile candidate, no live terrain changes.
export function buildSeamTile(g,x0,z0,size,step){
 if(![x0,z0,size,step].every(Number.isInteger)||size<1||step<1||size%step||x0<0||z0<0||x0+size>=g.n||z0+size>=g.n)throw Error("tile bounds");
 const x1=x0+size,z1=z0+size,p=[],norm=[],uv=[],indices=[],grid=[],ids=new Map();
 const vertex=(x,z)=>{
  const key=x+","+z;if(ids.has(key))return ids.get(key);
  const wx=g.w.minX+x*g.c,wz=g.w.minZ+z*g.c,i=p.length/3;
  const y=Number.isInteger(x)&&Number.isInteger(z)?g.at(x,z):g.heightAt(wx,wz);
  const n=g.normal(Math.round(x),Math.round(z));
  p.push(wx,y,wz);norm.push(...n);uv.push(wx,-wz);grid.push([x,z]);ids.set(key,i);return i;
 };
 for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){
  const a=vertex(x,z),b=vertex(x+step,z),c=vertex(x,z+step),d=vertex(x+step,z+step);
  if(step===1||!(x===x0||z===z0||x+step===x1||z+step===z1)){indices.push(a,c,b,b,c,d);continue;}
  // Boundary edges always retain all original lattice vertices; interior edges remain coarse.
  const ring=[a];
  if(x===x0)for(let k=1;k<step;k++)ring.push(vertex(x,z+k));
  ring.push(c);
  if(z+step===z1)for(let k=1;k<step;k++)ring.push(vertex(x+k,z+step));
  ring.push(d);
  if(x+step===x1)for(let k=1;k<step;k++)ring.push(vertex(x+step,z+step-k));
  ring.push(b);
  if(z===z0)for(let k=1;k<step;k++)ring.push(vertex(x+step-k,z));
  const m=vertex(x+step/2,z+step/2);
  for(let k=0;k<ring.length;k++)indices.push(m,ring[k],ring[(k+1)%ring.length]);
 }
 return {p,norm,uv,indices,grid,step,bounds:{x0,z0,x1,z1},triangles:indices.length/3};
}
export function auditSeamTile(g,t){
 const {x0,z0,x1,z1}=t.bounds,w=x1-x0+1,h=z1-z0+1,values=new Float64Array(w*h).fill(NaN),edges=new Map();
 for(let i=0;i<t.indices.length;i+=3){
  const ids=t.indices.slice(i,i+3),[a,b,c]=ids.map(j=>t.grid[j]),[ay,by,cy]=ids.map(j=>t.p[j*3+1]);
  const area=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
  if(area<=0)throw Error("nonpositive winding");
  for(let k=0;k<3;k++){const u=ids[k],v=ids[(k+1)%3],key=Math.min(u,v)+","+Math.max(u,v),row=edges.get(key)||{count:0,orientation:0,u,v};row.count++;row.orientation+=u<v?1:-1;edges.set(key,row);}
  for(let z=Math.ceil(Math.min(a[1],b[1],c[1]));z<=Math.floor(Math.max(a[1],b[1],c[1]));z++)for(let x=Math.ceil(Math.min(a[0],b[0],c[0]));x<=Math.floor(Math.max(a[0],b[0],c[0]));x++){
   const u=((z-a[1])*(c[0]-a[0])-(x-a[0])*(c[1]-a[1]))/area,v=((b[1]-a[1])*(x-a[0])-(b[0]-a[0])*(z-a[1]))/area;
   if(u< -1e-9||v< -1e-9||u+v>1+1e-9)continue;
   const y=ay+u*(by-ay)+v*(cy-ay),j=(z-z0)*w+x-x0;
   if(Number.isFinite(values[j])&&Math.abs(values[j]-y)>1e-7)throw Error("inconsistent shared triangle sample");
   values[j]=y;
  }
 }
 let border=0,max=0,sum=0;
 for(const e of edges.values()){
  if(e.count===2){if(e.orientation!==0)throw Error("inconsistent edge orientation");continue;}
  if(e.count!==1)throw Error("nonmanifold edge");
  const a=t.grid[e.u],b=t.grid[e.v];
  if(!((a[0]===b[0]&&(a[0]===x0||a[0]===x1))||(a[1]===b[1]&&(a[1]===z0||a[1]===z1)))||Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])!==1)throw Error("cracked interior or coarse perimeter");
  border++;
 }
 if(border!==2*(w+h-2))throw Error("perimeter count");
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
  const y=values[(z-z0)*w+x-x0];if(!Number.isFinite(y))throw Error("uncovered source sample");
  const e=Math.abs(y-g.at(x,z));if((x===x0||x===x1||z===z0||z===z1)&&e>1e-8)throw Error("perimeter height error");max=Math.max(max,e);sum+=e*e;
 }
 return {triangles:t.triangles,maxErrorM:max,rmsErrorM:Math.sqrt(sum/values.length),samples:values.length,borderEdges:border};
}
export function planGoldenTiles(g,{size=10,maxErrorM=.25,checkpointRadius=30,riverBuffer=10,shoreBuffer=10}={}){
 if((g.n-1)%size||!Number.isFinite(maxErrorM)||maxErrorM<=0)throw Error("invalid plan");
 const rectDist=(x,z,r)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1));
 const segDist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
 const out=[];
 for(let z=0;z<g.n-1;z+=size)for(let x=0;x<g.n-1;x+=size){
  const r={x0:g.w.minX+x*g.c,z0:g.w.minZ+z*g.c,x1:g.w.minX+(x+size)*g.c,z1:g.w.minZ+(z+size)*g.c},cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,rad=size*g.c/Math.SQRT2;
  const reason=[];
  if(g.meta.checkpoints.some(q=>rectDist(q.x,q.z,r)<=checkpointRadius))reason.push("checkpoint");
  if(g.meta.rivers.some(q=>q.pts.slice(1).some((b,i)=>segDist(cx,cz,q.pts[i],b)<=rad+riverBuffer)))reason.push("river");
  const lake=g.meta.lake,d=Math.hypot(cx-lake.x,cz-lake.z);if(Math.abs(d-lake.r)<=rad+shoreBuffer)reason.push("shore");
  if(g.meta.village.buildings.some(q=>rectDist(q.x,q.z,r)<=q.r+2)||rectDist(g.meta.stable.x,g.meta.stable.z,r)<=Math.hypot(g.meta.stable.w,g.meta.stable.d)/2+2)reason.push("building");
  let choice;
  for(const s of reason.length?[1]:[10,5,2,1].filter(v=>size%v===0)){const tile=buildSeamTile(g,x,z,size,s),audit=auditSeamTile(g,tile);if(audit.maxErrorM<=maxErrorM+1e-9){choice={tile,audit};break;}}
  if(!choice)throw Error("no accepted tile");
  out.push({x,z,reason,step:choice.tile.step,...choice.audit});
 }
 return out;
}

export function assembleGoldenTiles(g,rows,size=10){
 const p=[],norm=[],uv=[],indices=[],ids=new Map(),edgeMap=new Map();
 for(const row of rows){
  const t=buildSeamTile(g,row.x,row.z,size,row.step),map=t.grid.map(([x,z],i)=>{
   const key=x+","+z;
   if(ids.has(key)){const j=ids.get(key);for(let k=0;k<3;k++)if(p[j*3+k]!==t.p[i*3+k]||norm[j*3+k]!==t.norm[i*3+k])throw Error("shared vertex mismatch");return j;}
   const j=p.length/3;ids.set(key,j);p.push(...t.p.slice(i*3,i*3+3));norm.push(...t.norm.slice(i*3,i*3+3));uv.push(...t.uv.slice(i*2,i*2+2));return j;
  });
  for(const i of t.indices)indices.push(map[i]);
 }
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
  const a=indices[i+k],b=indices[i+(k+1)%3],key=Math.min(a,b)+","+Math.max(a,b),e=edgeMap.get(key)||{a,b,n:0,dir:0};e.n++;e.dir+=a<b?1:-1;edgeMap.set(key,e);
 }
 let boundary=0;
 for(const e of edgeMap.values()){
  if(e.n===2&&e.dir===0)continue;
  if(e.n!==1)throw Error("nonmanifold combined mesh");
  const ax=p[e.a*3],az=p[e.a*3+2],bx=p[e.b*3],bz=p[e.b*3+2];
  if(!((ax===bx&&(ax===g.w.minX||ax===g.w.maxX))||(az===bz&&(az===g.w.minZ||az===g.w.maxZ))))throw Error("unmatched interior seam");
  boundary++;
 }
 if(boundary!==4*(g.n-1))throw Error("outer boundary");
 return {p,norm,uv,indices,step:"adaptive",triangles:indices.length/3,vertices:p.length/3,outerBoundaryEdges:boundary,interiorEdges:edgeMap.size-boundary};
}
export function tileMapSvg(g,rows,size=10){
 const W=900,H=680,s=1.12,ox=34,oy=34,px=x=>ox+(x-g.w.minX)*s,pz=z=>oy+(z-g.w.minZ)*s,colors={1:"#dcb36a",2:"#8ca66f",5:"#4c8f80",10:"#326079"},e=[];
 e.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#15251f"/><g font-family="system-ui, sans-serif">`);
 for(const r of rows)e.push(`<rect x="${px(g.w.minX+r.x*g.c)}" y="${pz(g.w.minZ+r.z*g.c)}" width="${size*g.c*s}" height="${size*g.c*s}" fill="${colors[r.step]}" stroke="#15251f" stroke-width=".55"${r.reason.length?' stroke-dasharray="2 1"':""}/>`);
 e.push(`<defs><clipPath id="clip"><rect x="${ox}" y="${oy}" width="560" height="560"/></clipPath></defs><g clip-path="url(#clip)">`);
 for(const river of g.meta.rivers)e.push(`<polyline points="${river.pts.map(p=>`${px(p[0])},${pz(p[1])}`).join(" ")}" fill="none" stroke="#ace7f3" stroke-width="2"/>`);
 const l=g.meta.lake;e.push(`<circle cx="${px(l.x)}" cy="${pz(l.z)}" r="${l.r*s}" fill="#a5d7e2" fill-opacity=".13" stroke="#ace7f3" stroke-width="1.5"/>`);
 for(const q of g.meta.checkpoints)e.push(`<circle cx="${px(q.x)}" cy="${pz(q.z)}" r="5" fill="#fff8df" stroke="#192b24"/><text x="${px(q.x)+8}" y="${pz(q.z)-8}" font-size="12" font-weight="700" fill="#fff8df" stroke="#15251f" stroke-width=".8" paint-order="stroke">${q.id}</text>`);
 e.push(`</g><rect x="${ox}" y="${oy}" width="560" height="560" fill="none" stroke="#c0cfbd"/><text x="620" y="57" font-size="21" fill="#f0efdd" font-weight="700">TERRAIN LOD</text><text x="620" y="83" font-size="13" fill="#c0cfbd">Seed 42 · error cap 0.25 m</text>`);
 let y=130;
 for(const step of [1,2,5,10]){e.push(`<rect x="620" y="${y-15}" width="22" height="22" fill="${colors[step]}"/><text x="654" y="${y}" font-size="15" fill="#f0efdd">${step*g.c} m spacing · ${rows.filter(r=>r.step===step).length} tiles</text>`);y+=45;}
 const total=rows.reduce((n,r)=>n+r.triangles,0);
 e.push(`<text x="620" y="352" fill="#f0efdd" font-size="25" font-weight="700">${total.toLocaleString("en-US")} triangles</text><text x="620" y="378" fill="#b5dcb5" font-size="15">vs 125,000 full grid</text><text x="620" y="418" fill="#f0efdd" font-size="14">208 protected tiles</text><text x="620" y="440" fill="#c0cfbd" font-size="13">Full 2 m shared borders</text><text x="620" y="462" fill="#c0cfbd" font-size="13">Water extent schematic</text><text x="34" y="640" font-size="13" fill="#c0cfbd">Actual heightfield-derived offline candidate · not a game render or device measurement</text></g></svg>`);
 return e.join("\n");
}
