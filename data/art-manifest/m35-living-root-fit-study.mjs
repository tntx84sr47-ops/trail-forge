// V10.9-ART matched synthetic terrain study, not a game-world or GPU benchmark.
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {fitLivingRoot,rootEndVertexIds} from "./m35-living-root-fit.mjs";
export function studyTerrain(x,z){
 const height=.18*x+.08*z+.032*Math.sin(x*4.3)*Math.sin(z*4.8)+.016*Math.cos(x*8.5+z*3.2);
 const water=Math.hypot(x-1.8,z+.6)<.48,blocked=Math.abs(z-1.2)<.14;
 return {height,blocked,waterDepth:water?.08:0,clearance:Math.min(Math.hypot(x-1.8,z+.6)-.48,Math.abs(z-1.2)-.14)};
}
export function runLivingRootStudy(){
 const results=[],counts={},accepted=[];
 for(let row=0;row<16;row++)for(let col=0;col<16;col++){
  const k=row*16+col,p={id:"study:"+k,x:(col-7.5)*.42,z:(row-7.5)*.42,yaw:k*2.399963229728653,scale:.8+(k%5)*.1,meshSeed:42+k,lod:k%2};
  const a=fitLivingRoot(p,studyTerrain);results.push({p,a});counts[a.accepted?"accepted":a.reason]=(counts[a.accepted?"accepted":a.reason]||0)+1;
  if(a.accepted)accepted.push(a);
 }
 const mean=k=>accepted.reduce((s,a)=>s+a[k],0)/accepted.length;
 return {results,counts,accepted:accepted.length,legacyExposedEnds:accepted.filter(a=>a.legacyMinEndDepth<0).length,meanLegacyLift:mean("legacyMinVertexLift"),minNewEndDepth:Math.min(...accepted.map(a=>a.minEndDepth)),minLegacyEndDepth:Math.min(...accepted.map(a=>a.legacyMinEndDepth)),meanExposure:mean("exposedVertexFraction"),meanCalls:mean("sampleCalls")};
}
export function livingRootFitBoard(){
 const study=runLivingRootStudy(),sample=study.results.filter(r=>r.a.accepted).sort((a,b)=>b.a.legacyMinVertexLift-a.a.legacyMinVertexLift)[0];
 const {p,a}=sample,mesh=livingGroundMesh("root_fan",p.meshSeed,p.lod),ends=new Set(rootEndVertexIds(mesh));
 const world=mesh.positions.reduce((arr,v,i)=>{if(i%3===0){const q=mesh.positions.slice(i,i+3).map(x=>x*p.scale);arr.push(a.position.map((v,j)=>v+q.reduce((s,x,k)=>s+x*a.basis[k][j],0)));}return arr;},[]);
 const minX=Math.min(...world.map(v=>v[0]))-.08,maxX=Math.max(...world.map(v=>v[0]))+.08;
 const minY=Math.min(...world.map(v=>v[1]))-.045,maxY=Math.max(...world.map(v=>v[1]))+a.legacyMinVertexLift+.04;
 const X=x=>40+(x-minX)/(maxX-minX)*400,Y=(y,offset)=>offset+160-(y-minY)/(maxY-minY)*148;
 const fmt=n=>n.toFixed(2),line=(x1,y1,x2,y2,c)=>`<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" stroke="${c}" stroke-width=".55" opacity=".45"/>`;
 // Plot exact vertex clearance against each vertex's own terrain sample.
 // Vertical coordinate is relative to sampled terrain, not a projected terrain surface.
 const gap=world.map(v=>v[1]-studyTerrain(v[0],v[2]).height),lo=Math.min(...gap)-.025,hi=Math.max(...gap)+a.legacyMinVertexLift+.025;
 const yy=(g,o)=>o+154-(g-lo)/(hi-lo)*142;
 let panels="";
 for(const [j,lift] of [a.legacyMinVertexLift,0].entries()){
  const o=62+j*208,zero=yy(0,o);
  panels+=`<rect x="40" y="${o}" width="400" height="160" fill="#34332a"/><rect x="40" y="${fmt(zero)}" width="400" height="${fmt(o+160-zero)}" fill="#6b5940" opacity=".65"/><line x1="40" x2="440" y1="${fmt(zero)}" y2="${fmt(zero)}" stroke="#c5ad83" stroke-dasharray="4 3"/>`;
  for(let i=0;i<mesh.indices.length;i+=3){
   const t=mesh.indices.slice(i,i+3);for(let k=0;k<3;k++){const u=t[k],v=t[(k+1)%3];panels+=line(X(world[u][0]),yy(gap[u]+lift,o),X(world[v][0]),yy(gap[v]+lift,o),"#bc9b6d");}
  }
  for(const i of ends)panels+=`<circle cx="${fmt(X(world[i][0]))}" cy="${fmt(yy(gap[i]+lift,o))}" r="2.1" fill="${gap[i]+lift>0?"#f28c78":"#8bce9e"}"/>`;
  panels+=`<text x="40" y="${o-9}">${j?"Datum anchored":"Minimum-vertex lift control"} | shallowest end depth: ${((a.minEndDepth-lift)*100).toFixed(1)} cm</text><text x="444" y="${fmt(zero+3)}" font-size="9">0</text>`;
 }
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="490" viewBox="0 0 480 490"><rect width="480" height="490" fill="#24251f"/><g fill="#f2ebdb" font-family="sans-serif" font-size="11"><text x="18" y="18" font-size="14">M3.5 V10.9-ART | sampled root clearance</text><text x="18" y="34" font-size="10">Actual mesh edges; vertical axis relative to terrain at each vertex.</text>${panels}<text x="18" y="460">Green = buried cap vertex; red = exposed cap vertex.</text><text x="18" y="476">Synthetic terrain; not a native game render.</text></g></svg>\n`;
 return {svg,study,example:{id:p.id,lod:p.lod,legacyLift:a.legacyMinVertexLift,newDepth:a.minEndDepth,oldDepth:a.legacyMinEndDepth}};
}
