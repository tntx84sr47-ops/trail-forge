// CIVIC-KIT-1: review candidate, visual data only, no authority or collision.
function buildCivic(type,tier=1,stage="done",region="lake"){
 const TYPES=["sawmill","forge","warehouse","waterworks","aqueduct","bridge","port","researchHall"];
 const STAGES=["foundation","frame","walls","roof","done"];
 const PALETTES={lake:["#8d8270","#70533b","#b09b75","#53666a"],forest:["#77796c","#604535","#a4885e","#465b48"],meadow:["#ad9775","#8b6240","#d5bf93","#8a6248"],ridge:["#85868b","#5b534d","#a6a5a1","#484e58"],lighthouse:["#c4b497","#745c43","#d6c8ac","#557f84"]};
 if(!TYPES.includes(type)||![1,2,3].includes(tier)||!STAGES.includes(stage)||!Object.hasOwn(PALETTES,region))throw Error("unknown civic variant");
 const [stone,wood,light,roof]=PALETTES[region],metal="#686f73",water="#588d97";
 const P=[],C=[],parts=[],anchors=[];let current="";
 const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 const rgb=h=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255));
 const tri=(a,b,c,hex)=>{for(const p of [a,b,c]){P.push(...p);C.push(...rgb(hex))}};
 const quad=(a,b,c,d,h)=>{tri(a,b,c,h);tri(a,c,d,h)};
 function part(name,fn){const start=P.length/9;fn();parts.push({name,firstTriangle:start,triangles:P.length/9-start});current=name}
 // Axes: x east, y up, z south. Closed outward-wound convex prism from CCW polygon on XY.
 function prism(poly,z0,z1,h){
  const A=poly.map(([x,y])=>[x,y,z0]),B=poly.map(([x,y])=>[x,y,z1]);
  for(let i=1;i<A.length-1;i++){tri(A[0],A[i+1],A[i],h);tri(B[0],B[i],B[i+1],h)}
  for(let i=0;i<A.length;i++){const j=(i+1)%A.length;quad(A[i],A[j],B[j],B[i],h)}
 }
 function box(x,y,z,w,h,d,c){prism([[x-w/2,y],[x+w/2,y],[x+w/2,y+h],[x-w/2,y+h]],z-d/2,z+d/2,c)}
 function gable(x,y,z,w,h,d,c){prism([[x-w/2,y],[x+w/2,y],[x,y+h]],z-d/2,z+d/2,c)}
 // Ring of closed convex voussoirs. The opening remains physically empty in geometry.
 function arch(x,y,z,r,thick,d,c){
  const steps=12;for(let i=0;i<steps;i++){const a=i*Math.PI/steps,b=(i+1)*Math.PI/steps;const p=(rr,t)=>[x+rr*Math.cos(t),y+rr*Math.sin(t)];prism([p(r,a),p(r+thick,a),p(r+thick,b),p(r,b)],z-d/2,z+d/2,c)}
 }
 const si=STAGES.indexOf(stage),S=1+(tier-1)*.25;let width=0,depth=0;
 const foundation=(w,d)=>{width=w;depth=d;part("foundation",()=>box(0,0,0,w,.26,d,stone))};
 const columns=(w,d,h)=>part("frame",()=>{for(const x of [-w*.43,w*.43])for(const z of [-d*.43,0,d*.43])box(x,.26,z,.28,h,.28,wood);for(const x of [-w*.43,w*.43])box(x,h+.22,0,.3,.24,d*.94,wood)});
 const shell=(w,d,h)=>part("walls",()=>{
  // front loading opening, no solid box behind it
  const a=w*.2;for(const x of [-w*.35,w*.35])box(x,.26,d*.48,w*.3,h,.19,light);
  box(0,.26+h*.72,d*.48,a*2,h*.28,.19,light);
  box(0,.26,-d*.48,w,h,.19,light);
  for(const x of [-w*.48,w*.48])box(x,.26,0,.19,h,d*.96,light);
 });
 const top=(w,d,h)=>part("roof",()=>gable(0,h+.26,0,w*1.12,w*.22,d*1.08,roof));
 const entrance=(x,z,kind)=>anchors.push({id:kind,x,y:.26,z});
 if(["sawmill","forge","warehouse","researchHall"].includes(type)){
  const w=(type==="warehouse"?9:type==="researchHall"?8:6)*S,d=(type==="warehouse"?11:7)*S,h=3.1*S;foundation(w,d);entrance(0,d*.5+.8,"entrance");entrance(w*.28,d*.5+.8,"loading");
  if(si>=1)columns(w,d,h);
  if(si>=2)shell(w,d,h);
  if(si>=3)top(w,d,h);
  if(si>=4)part("equipment",()=>{
   if(type==="sawmill"){for(let k=0;k<tier+1;k++){box(-w*.26,.26,k*.65-d*.2,.62,.56,1.2,wood);box(w*.25,.26,k*.85-d*.25,.7,.55,.7,wood)}box(w*.28,.26,d*.32,.8,.84,.8,metal)}
   if(type==="forge"){box(-w*.3,.26,-d*.26,1.25,1.1,1.1,stone);box(-w*.3,1.36,-d*.26,.65,h+1.05,.65,stone);box(w*.24,.26,d*.18,.65,.72,.5,metal);box(w*.24,.98,d*.18,1,.25,.6,metal)}
   if(type==="warehouse"){for(let i=0;i<tier+2;i++)for(const x of [-w*.3,w*.3])box(x,.26,-d*.31+i*.75,.66,.62,.65,wood)}
   if(type==="researchHall"){for(const x of [-w*.28,w*.28]){box(x,.26,0,.85,.84,1.6,wood);box(x,1.1,0,1,.12,1.8,light)}box(0,.26,-d*.32,1.1,1.4,.55,wood)}
  });
 }else if(type==="bridge"||type==="aqueduct"){
  const spans=tier+1,r=2.4,thick=.48,pier=.95,step=2*(r+thick)+pier,deck=type==="bridge"?3.4:1.7,spring=2.1+tier*.5;const w=spans*step+1;
  // No continuous foundation across water. Each pier is its own footing.
  width=w;depth=deck+1;
  const start=-spans*step/2;
  part("foundation",()=>{for(let i=0;i<=spans;i++)box(start+i*step,0,0,pier+.44,.35,deck+.64,stone)});
  if(si>=1)part("piers",()=>{for(let i=0;i<=spans;i++)box(start+i*step,.35,0,pier+.12,spring-.35,deck,stone)});
  if(si>=2)part("arches",()=>{for(let i=0;i<spans;i++)arch(start+(i+.5)*step,spring,0,r,thick,deck,light)});
  const y=spring+r+thick;
  if(si>=3)part("deck",()=>box(0,y,0,w,.32,deck,stone));
  if(si>=4)part("fittings",()=>{for(const z of [-deck*.44,deck*.44])box(0,y+.32,z,w,type==="bridge"?.55:.72,.18,light);if(type==="aqueduct")box(0,y+.34,0,w-.3,.045,deck*.76,water)});
  anchors.push({id:"entry-west",x:-w/2,y:y+.32,z:0},{id:"entry-east",x:w/2,y:y+.32,z:0});
 }else if(type==="waterworks"){
  const w=6*S,d=6*S;foundation(w,d);entrance(0,d/2+.5,"service");
  if(si>=1)part("frame",()=>{for(const x of [-w*.4,w*.4])for(const z of [-d*.4,d*.4])box(x,.26,z,.35,2.4,.35,stone)});
  if(si>=2)part("cistern",()=>{for(const x of [-w*.37,w*.37])box(x,.26,0,.4,1.4,d*.78,stone);for(const z of [-d*.37,d*.37])box(0,.26,z,w*.78,1.4,.4,stone)});
  if(si>=3)part("roof",()=>gable(0,2.66,0,w,1.1,d,roof));
  if(si>=4)part("water-and-pump",()=>{box(0,1.04,0,w*.68,.04,d*.68,water);box(w*.18,.26,d*.4,.3,1.65,.3,metal);box(w*.18,1.65,d*.48,.3,.2,.6,metal)});
 }else{
  const w=7*S,d=10*S; width=w;depth=d;
  part("foundation",()=>{for(const x of [-w*.4,w*.4])for(let i=0;i<=tier+2;i++)box(x,0,-d*.45+i*d*.9/(tier+2),.45,1.45,.45,wood)});
  if(si>=1)part("frame",()=>{for(const x of [-w*.37,w*.37])box(x,1.05,0,.35,.32,d,wood)});
  if(si>=2)part("pier",()=>{for(let i=0;i<Math.ceil(d/.5);i++)box(0,1.37,-d/2+.25+i*.5,w,.18,.48,light)});
  if(si>=3)part("loading-crane",()=>{box(w*.3,1.55,-d*.2,.4,3,.4,wood);box(w*.16,4.4,-d*.2,w*.5,.26,.26,wood);box(-w*.07,3.1,-d*.2,.06,1.3,.06,metal)});
  if(si>=4)part("bollards-and-cargo",()=>{for(const z of [-d*.35,0,d*.35])box(-w*.45,1.55,z,.24,.35,.24,metal);for(let i=0;i<tier+1;i++)box(w*.25,1.55,d*.1+i*.75,.7,.65,.68,wood)});
  anchors.push({id:"land-entry",x:0,y:1.55,z:d/2},{id:"berth",x:-w/2,y:1.55,z:0});
 }
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(let i=0;i<P.length;i++) {let a=i%3;bounds.min[a]=Math.min(bounds.min[a],P[i]);bounds.max[a]=Math.max(bounds.max[a],P[i])}
 return {position:P,color:C,triangles:P.length/9,parts,anchors,bounds,footprint:{width,depth},type,tier,stage,region};
}
function testCivic(){
 let checks=0,count=0,min=Infinity,max=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 for(const type of ["sawmill","forge","warehouse","waterworks","aqueduct","bridge","port","researchHall"])for(const tier of [1,2,3])for(const region of ["lake","forest","meadow","ridge","lighthouse"]){
 let last=0;
 for(const stage of ["foundation","frame","walls","roof","done"]){
 const a=buildCivic(type,tier,stage,region);count++;min=Math.min(min,a.triangles);max=Math.max(max,a.triangles);
 ok(a.triangles>last&&a.triangles<=2200,"stage monotonic/budget");last=a.triangles;
 ok(a.position.length===a.color.length&&a.position.every(Number.isFinite)&&a.color.every(x=>Number.isFinite(x)&&x>=0&&x<=1),"data");
 ok(a.parts.reduce((s,p)=>s+p.triangles,0)===a.triangles,"part census");
 ok(JSON.stringify(a)===JSON.stringify(buildCivic(type,tier,stage,region)),"determinism");
 ok(a.bounds.min[1]===0&&a.anchors.every(x=>[x.x,x.y,x.z].every(Number.isFinite)),"bounds/anchors");
 for(let i=0;i<a.position.length;i+=9){const p=a.position.slice(i,i+3),q=a.position.slice(i+3,i+6),r=a.position.slice(i+6,i+9),u=q.map((v,j)=>v-p[j]),v=r.map((x,j)=>x-p[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-9)throw Error("degenerate")}
 }
 }
 return {count,checks,min,max}
}
export {buildCivic,testCivic};
