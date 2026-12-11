// FAUNA-03B: face-weighted charts and block-aligned isolated packing.
export function faunaDetailCharts(mesh,charts,{faceBoost=1.35,dentalBoost=2}={}){
 const head=mesh.kind==="deer"?.62:mesh.kind==="boar"?.53:.215;
 return charts.map(c=>{let face=0,dental=0;for(const m of c.members){const z=m.ids.reduce((s,i)=>s+mesh.positions[i*3+2],0)/3;if(z>head)face++;if(mesh.kind==="boar"&&m.face>=mesh.parts[0].count)dental++;}
 const weight=dental?dentalBoost:1+(faceBoost-1)*face/c.members.length;
 const scale=p=>p.map(x=>x*weight);return {...c,lo:scale(c.lo),hi:scale(c.hi),vertices:new Map([...c.vertices].map(([i,p])=>[i,scale(p)])),members:c.members.map(m=>({...m,xy:m.xy.map(scale)})),densityWeight:weight,dental:!!dental,faceFraction:face/c.members.length};
 });
}
export function packAlignedFauna(charts,size,{pad=8,alignment=8}={}){
 if(![512,1024,2048].includes(size)||![4,8,16].includes(alignment)||!Number.isInteger(pad)||pad<alignment||pad>24)throw Error("packing inputs");
 const align=x=>Math.ceil(x/alignment)*alignment;
 function attempt(scale){const rows=charts.map((c,i)=>({i,w:align(Math.ceil((c.hi[0]-c.lo[0])*scale)+2*pad+2),h:align(Math.ceil((c.hi[1]-c.lo[1])*scale)+2*pad+2)})).sort((a,b)=>b.h-a.h||b.w-a.w||a.i-b.i);let free=[{x:0,y:0,w:size,h:size}],rects=[];
 for(const row of rows){const fits=free.filter(f=>f.w>=row.w&&f.h>=row.h).sort((a,b)=>Math.min(a.w-row.w,a.h-row.h)-Math.min(b.w-row.w,b.h-row.h)||a.w*a.h-b.w*b.h||a.y-b.y||a.x-b.x);if(!fits.length)return null;
 const f=fits[0],r={x:f.x,y:f.y,w:row.w,h:row.h};rects[row.i]=r;const next=[];for(const v of free){if(r.x>=v.x+v.w||r.x+r.w<=v.x||r.y>=v.y+v.h||r.y+r.h<=v.y){next.push(v);continue;}if(r.x>v.x)next.push({...v,w:r.x-v.x});if(r.x+r.w<v.x+v.w)next.push({x:r.x+r.w,y:v.y,w:v.x+v.w-r.x-r.w,h:v.h});if(r.y>v.y)next.push({...v,h:r.y-v.y});if(r.y+r.h<v.y+v.h)next.push({x:v.x,y:r.y+r.h,w:v.w,h:v.y+v.h-r.y-r.h});}
 free=next.filter((a,i)=>!next.some((b,j)=>i!==j&&a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h&&(a.w*a.h<b.w*b.h||j<i)));
 }return rects;}
 let lo=0,hi=size*32,best=attempt(0);if(!best)throw Error("padding exceeds atlas");for(let i=0;i<32;i++){const mid=(lo+hi)/2,r=attempt(mid);if(r){lo=mid;best=r;}else hi=mid;}return {size,pad,alignment,scale:lo,rects:best};
}
