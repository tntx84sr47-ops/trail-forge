// EARTHWORKS-1: read-only survey, visual preview and material-volume estimate; not engineering or terrain authority.
function surveyEarthworks(p,terrain){
 const finite=Number.isFinite, reject=reason=>({ok:false,reason});
 if(!p||!terrain||typeof terrain.heightAt!=="function"||typeof terrain.protectedAt!=="function"||!Number.isSafeInteger(terrain.revision)||terrain.revision<0||p.revision!==terrain.revision)return reject("stale-or-invalid-survey");
 if(!["road","terrace","yard"].includes(p.kind)||!["x","z","length","width","yaw","grade","crossfall","startY"].every(k=>finite(p[k])))return reject("invalid-parameters");
 if(p.length<4||p.length>80||p.width<2||p.width>24||Math.abs(p.grade)>(p.kind==="road"?.12:.02)||Math.abs(p.crossfall)>.04)return reject("outside-design-limits");
 const {x,z,length,width,yaw,grade,crossfall,startY}=p;
 const dx=Math.sin(yaw),dz=Math.cos(yaw),nx=Math.cos(yaw),nz=-Math.sin(yaw);
 const along=Math.ceil(length),across=Math.ceil(width),ds=length/along,dw=width/across;
 const cells=[],vertices=[],grid=[];let cut=0,fill=0,maxDelta=0,edgeHeight=0;
 for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){
  const s=i*ds,t=j*dw-width/2,X=x+dx*s+nx*t,Z=z+dz*s+nz*t;
  if(Math.abs(X)>1000||Math.abs(Z)>1000||terrain.protectedAt(X,Z))return reject("protected-or-outside");
  const before=terrain.heightAt(X,Z),after=startY+grade*s+crossfall*t;
  if(!finite(before)||!finite(after))return reject("unknown-terrain");
  const delta=after-before;if(Math.abs(delta)>3)return reject("earthwork-depth-limit");
  maxDelta=Math.max(maxDelta,Math.abs(delta));if(j===0||j===across)edgeHeight=Math.max(edgeHeight,Math.abs(delta));
  grid.push({x:X,z:Z,before,after,delta});
 }
 // Midpoint integration on <=1m cells, with extra protected mask checks. No terrain writes.
 for(let i=0;i<along;i++)for(let j=0;j<across;j++){
  const s=(i+.5)*ds,t=(j+.5)*dw-width/2,X=x+dx*s+nx*t,Z=z+dz*s+nz*t;
  if(terrain.protectedAt(X,Z))return reject("protected-or-outside");
  const before=terrain.heightAt(X,Z),after=startY+grade*s+crossfall*t,d=after-before;
  if(!finite(d)||Math.abs(d)>3)return reject("earthwork-depth-limit");
  maxDelta=Math.max(maxDelta,Math.abs(d));const v=d*ds*dw;
  if(v>0)fill+=v;else cut-=v;
  cells.push({x:X,z:Z,delta:d,area:ds*dw});
 }
 // Optimistic geometric estimate: 80% of excavated volume usable as compacted fill.
 // Material suitability, moisture, haul and engineering review must be authoritative.
 const reuse=Math.min(fill,cut*.8),importFill=fill-reuse,exportSpoil=cut-reuse/.8;
 const gradeLimit=p.kind==="road"?.12:.02;
 const idx=(i,j)=>i*(across+1)+j;
 function triangle(a,b,c){for(const v of [a,b,c])vertices.push(v.x,v.after+.015,v.z)}
 for(let i=0;i<along;i++)for(let j=0;j<across;j++){
  const a=grid[idx(i,j)],b=grid[idx(i,j+1)],c=grid[idx(i+1,j+1)],d=grid[idx(i+1,j)];
  triangle(a,d,c);triangle(a,c,b);
 }
 const round=n=>Math.round(n*1000)/1000;
 return {ok:true,revision:p.revision,kind:p.kind,area:round(length*width),cut:round(cut),fill:round(fill),reuse:round(reuse),importFill:round(importFill),exportSpoil:round(exportSpoil),maxDelta:round(maxDelta),edgeHeight:round(edgeHeight),requiresEdgeReview:edgeHeight>.5,gradeLimit,grid,cells,vertices,triangles:vertices.length/9};
}
function testSurvey(){
 let checks=0;const ok=(v,msg)=>{if(!v)throw Error(msg);checks++};const near=(a,b)=>Math.abs(a-b)<.001;
 const p={kind:"road",revision:1,x:0,z:0,length:20,width:4,yaw:0,grade:0,crossfall:0,startY:10},terrain={revision:1,heightAt:()=>10,protectedAt:()=>false};
 const flat=surveyEarthworks(p,terrain);ok(flat.ok&&flat.cut===0&&flat.fill===0,"flat");
 const raised=surveyEarthworks({...p,startY:11},terrain);ok(raised.ok&&raised.fill===80&&raised.importFill===80&&raised.cut===0,"raised");
 const lowered=surveyEarthworks({...p,startY:9},terrain);ok(lowered.ok&&lowered.cut===80&&lowered.exportSpoil===80,"lowered");
 const mixed=surveyEarthworks(p,{...terrain,heightAt:x=>10+x*.5});ok(mixed.ok&&near(mixed.cut,20)&&near(mixed.fill,20)&&near(mixed.reuse,16)&&near(mixed.importFill,4)&&mixed.exportSpoil===0,"cross slope");
 ok(!surveyEarthworks({...p,revision:0},terrain).ok,"stale");ok(!surveyEarthworks({...p,grade:.13},terrain).ok,"grade");ok(!surveyEarthworks({...p,startY:14},terrain).ok,"deep");ok(!surveyEarthworks({...p,x:999},terrain).ok,"bounds");
 ok(!surveyEarthworks(p,{...terrain,protectedAt:(x,z)=>x===0&&z===10}).ok,"protected vertex");ok(!surveyEarthworks(p,{...terrain,protectedAt:(x,z)=>x===.5&&z===10.5}).ok,"protected midpoint");
 ok(!surveyEarthworks(p,{...terrain,heightAt:()=>NaN}).ok,"bad height");ok(!surveyEarthworks({...p,width:NaN},terrain).ok,"bad input");
 for(let seed=0;seed<50;seed++)for(const kind of ["road","terrace","yard"]){
  const q={...p,kind,yaw:seed*.11,length:12+seed%7,width:3+seed%4,grade:kind==="road"?.03:.01,crossfall:.015};
  const t={...terrain,heightAt:(x,z)=>10+.3*Math.sin(x*.16+seed)+.2*Math.cos(z*.2)};
  const a=surveyEarthworks(q,t);ok(a.ok,"valid");ok(a.vertices.every(Number.isFinite)&&a.triangles===2*Math.ceil(q.length)*Math.ceil(q.width),"geometry");ok(near(a.reuse+a.importFill,a.fill)||Math.abs(a.reuse+a.importFill-a.fill)<.002,"fill conservation");ok(Math.abs(a.exportSpoil+a.reuse/.8-a.cut)<.002,"cut conservation");ok(JSON.stringify(a)===JSON.stringify(surveyEarthworks(q,t)),"determinism");
  for(let i=0;i<a.vertices.length;i+=9){const b=a.vertices.slice(i,i+3),c=a.vertices.slice(i+3,i+6),d=a.vertices.slice(i+6,i+9);const y=(c[2]-b[2])*(d[0]-b[0])-(c[0]-b[0])*(d[2]-b[2]);if(y<=0)throw Error("wrong winding")}
 }
 return {checks,cases:150,flat:flat.area,mixed:{cut:mixed.cut,fill:mixed.fill,reuse:mixed.reuse,import:mixed.importFill}};
}
console.log(JSON.stringify(testSurvey()));
export {surveyEarthworks,testSurvey};
