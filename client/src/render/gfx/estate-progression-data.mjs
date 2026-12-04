// ESTATE-1 pure review candidate; visual LOD and completed-asset projection, not server authority.
function estateMesh(kind,region,variant=0){
 const palettes={lake:["#99816b","#77543a","#b6a07f","#52676b"],forest:["#85857a","#644b35","#9e865c","#465d4a"],meadow:["#b39a76","#89603e","#e0cc9f","#98664d"],ridge:["#8b8c91","#594f48","#b0aba4","#464c58"],lighthouse:["#c7b99e","#765c40","#e4d9c2","#507e88"]};
 const dims={tent:[3.4,4,1.9],cottage:[4.8,5.6,2.5],homestead:[7,6.5,3.2],manor:[9,8,5.5],estate:[13,10,6.1],market:[7,5,3.2]};
 if(!Object.hasOwn(dims,kind)||!Object.hasOwn(palettes,region)||![0,1,2].includes(variant))throw Error("invalid style");
 const [w,d,h]=dims[kind],[stone,wood,wall,roof]=palettes[region],glass="#54727b",trim="#b5a17b";
 const position=[],color=[];const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 function tri(a,b,c,hex){const rgb=[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255));for(const v of [a,b,c]){position.push(...v);color.push(...rgb)}}
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
 function prism(poly,z0,z1,col){const a=poly.map(([x,y])=>[x,y,z0]),b=poly.map(([x,y])=>[x,y,z1]);for(let i=1;i<a.length-1;i++){tri(a[0],a[i+1],a[i],col);tri(b[0],b[i],b[i+1],col)}for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(a[i],a[j],b[j],b[i],col)}}
 function box(x,y,z,ww,hh,dd,c){prism([[x-ww/2,y],[x+ww/2,y],[x+ww/2,y+hh],[x-ww/2,y+hh]],z-dd/2,z+dd/2,c)}
 function gable(x,y,z,ww,hh,dd,c){prism([[x-ww/2,y],[x+ww/2,y],[x,y+hh]],z-dd/2,z+dd/2,c)}
 function facade(x,y,ww,hh,z,col){quad([x-ww/2,y,z],[x+ww/2,y,z],[x+ww/2,y+hh,z],[x-ww/2,y+hh,z],col)}
 if(kind==="tent"){
  const a=[-w/2,.03,-d/2],b=[0,h,-d/2],c=[w/2,.03,-d/2],A=[a[0],a[1],d/2],B=[b[0],b[1],d/2],C=[c[0],c[1],d/2];
  quad(a,A,B,b,wall);quad(b,B,C,c,wall);quad(a,b,B,A,wall);quad(b,c,C,B,wall);
  box(0,0,-d/2+.12,.07,h,.07,wood);box(0,0,d/2-.12,.07,h,.07,wood);
 }else{
  const base=.24,door=kind==="market"?w*.38:1.15,panel=(w-door)/2;
  box(0,0,0,w,base,d,stone);
  for(const x of [-(door/2+panel/2),door/2+panel/2])box(x,base,d/2-.12,panel,h,.24,wall);
  box(0,base+2.05,d/2-.12,door,h-2.05,.24,wall);box(0,base,-d/2+.12,w,h,.24,wall);
  for(const x of [-w/2+.12,w/2-.12])box(x,base,0,.24,h,d,wall);
  gable(0,h+base,0,w+.5,(1+variant*.17)*w*.22,d+.6,roof);
  for(const x of [-w/2+.16,w/2-.16])for(const z of [-d/2+.15,d/2-.15])box(x,base,z,.26,h,.26,wood);
  const floors=h>4.5?2:1,n=kind==="estate"?3:kind==="manor"?2:1;
  for(let f=0;f<floors;f++)for(let i=0;i<n;i++)for(const s of [-1,1]){
    const x=s*(door/2+.7+i*(w/2-door/2-1)/n),y=base+1.05+f*2.5;
    facade(x,y,.75,.88,d/2+.016,wood);facade(x,y+.1,.56,.68,d/2+.02,glass);facade(x,y+.1,.055,.68,d/2+.024,trim);
  }
  if(kind!=="market"){box(-w*.31,base+h*.66,-d*.2,.6,h*.55,.6,stone);box(-w*.31,base+h*1.21,-d*.2,.76,.18,.76,stone)}
  if(["homestead","manor","estate"].includes(kind)){for(const x of [-w*.4,w*.4])box(x,base,d/2+.8,.19,2.4,.19,wood);box(0,base,d/2+.7,w*.86,.16,1.4,wood);box(0,base+2.4,d/2+.68,w*.88,.15,1.55,roof)}
  if(["manor","estate"].includes(kind)){box(0,base+2.5,d/2+.7,w*.55,.14,1.3,wood);for(const x of [-w*.27,0,w*.27])box(x,base+2.64,d/2+1.27,.09,.72,.09,wood);box(0,base+3.36,d/2+1.27,w*.55,.10,.11,wood)}
  if(kind==="estate")for(const x of [-w*.42,w*.42]){box(x,base,d/2+1.4,.65,.5,.65,stone);box(x,base+.5,d/2+1.4,.42,2,.42,stone)}
  if(kind==="market")for(const x of [-w*.36,w*.36]){box(x,base,d/2+.6,1.25,.85,.75,wood);box(x,base+.85,d/2+.6,1.35,.10,.85,trim)}
 }
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];position.forEach((v,i)=>{const a=i%3;min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v)});
 return {position,color,triangles:position.length/9,bounds:{min,max},nominal:{width:w,depth:d,height:h},entrance:{x:0,y:kind==="tent"?0:.24,z:d/2}};
}
function projectEstate(p){
 const tiers=["camp","cottage","homestead","manor","estate"],regions=["lake","forest","meadow","ridge","lighthouse"],fail=reason=>({ok:false,reason});
 if(!p||!tiers.includes(p.goal)||!regions.includes(p.region)||!Number.isSafeInteger(p.seed)||!Array.isArray(p.assets)||!Number.isFinite(p.width)||!Number.isFinite(p.depth)||p.width<6||p.depth<6||p.width>80||p.depth>80)return fail("invalid-plot");
 const ids=new Set(),finished=[],pending=[],all=[];
 for(const a of p.assets){
  if(!a||typeof a.id!=="string"||!a.id||ids.has(a.id)||!["tent","cottage","homestead","manor","estate","market","store","workshop","garden","well","stable"].includes(a.kind)||!["plan","foundation","frame","walls","roof","done"].includes(a.stage)||![a.x,a.z,a.width,a.depth].every(Number.isFinite)||a.width<=0||a.depth<=0)return fail("invalid-asset");
  ids.add(a.id);if(Math.abs(a.x)+a.width/2>p.width/2||Math.abs(a.z)+a.depth/2>p.depth/2)return fail("outside-plot");
  if(all.some(b=>Math.abs(a.x-b.x)<(a.width+b.width)/2&&Math.abs(a.z-b.z)<(a.depth+b.depth)/2))return fail("overlap");
  all.push(a);(a.stage==="done"?finished:pending).push(a);
 }
 const sort=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;finished.sort(sort);pending.sort(sort);
 const kinds=new Set(finished.map(a=>a.kind));
 const houseTier=tiers.reduce((v,k,i)=>kinds.has(i===0?"tent":k)?Math.max(v,i):v,-1);
 const requirements=[[],[],["store","garden"],["store","workshop","well"],["store","workshop","well","stable"]];
 const goal=tiers.indexOf(p.goal);let achieved=-1;for(let i=0;i<=houseTier;i++)if(requirements[i].every(k=>kinds.has(k)))achieved=i;
 const hash=id=>{let h=p.seed>>>0;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
 return {ok:true,achieved:achieved<0?null:tiers[achieved],missing:[...(houseTier<goal?[goal===0?"tent":tiers[goal]]:[]),...requirements[goal].filter(k=>!kinds.has(k))],visuals:finished.map(a=>({id:a.id,kind:a.kind,x:a.x,z:a.z,variant:hash(a.id)%3,region:p.region})),pending:pending.map(a=>a.id)};
}
function testEstate(){
 let checks=0,min=Infinity,max=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 for(const k of ["tent","cottage","homestead","manor","estate","market"])for(const r of ["lake","forest","meadow","ridge","lighthouse"])for(const v of [0,1,2]){
 const a=estateMesh(k,r,v);ok(a.triangles>0&&a.triangles<=650,"budget "+k+" "+a.triangles);ok(a.position.length===a.color.length&&a.position.every(Number.isFinite),"finite");ok(a.color.every(x=>x>=0&&x<=1),"color");ok(JSON.stringify(a)===JSON.stringify(estateMesh(k,r,v)),"stable");
 for(let i=0;i<a.position.length;i+=9){const p=a.position.slice(i,i+3),q=a.position.slice(i+3,i+6),r=a.position.slice(i+6,i+9),u=q.map((x,j)=>x-p[j]),v=r.map((x,j)=>x-p[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-9)throw Error("degenerate")}
 min=Math.min(min,a.triangles);max=Math.max(max,a.triangles);
 }
 const p={goal:"estate",region:"lake",seed:1,width:30,depth:30,assets:[{id:"h",kind:"cottage",stage:"done",x:0,z:0,width:5,depth:6},{id:"s",kind:"store",stage:"foundation",x:8,z:0,width:3,depth:3}]};
 const a=projectEstate(p);ok(a.ok&&a.achieved==="cottage"&&a.visuals.length===1&&a.missing.includes("estate"),"no fake wealth");ok(a.pending[0]==="s","unfinished");ok(JSON.stringify(a.visuals)===JSON.stringify(projectEstate({...p,goal:"cottage"}).visuals),"no morph");ok(JSON.stringify(a)===JSON.stringify(projectEstate({...p,assets:p.assets.slice().reverse()})),"order");ok(!projectEstate({...p,assets:[...p.assets,{...p.assets[0],id:"dup"}]}).ok,"overlap");ok(!projectEstate({...p,width:6}).ok,"bounds");return{checks,models:90,min,max};
}
console.log(JSON.stringify(testEstate()));
export {estateMesh,projectEstate,testEstate};
