// Uniform physical texel density, deterministic shelf packing and isolated chart gutters.
export function packFaunaCharts(charts,size,pad=8){
 if(![256,512,1024,2048].includes(size)||!Number.isInteger(pad)||pad<2||pad>16)throw Error("pack inputs");
 const attempt=scale=>{const rows=charts.map((c,i)=>({i,w:Math.ceil((c.hi[0]-c.lo[0])*scale)+2*pad+2,h:Math.ceil((c.hi[1]-c.lo[1])*scale)+2*pad+2})).sort((a,b)=>b.h-a.h||b.w-a.w||a.i-b.i),shelves=[],out=[];let y=0;for(const r of rows){if(r.w>size||r.h>size)return null;let best=shelves.filter(s=>s.h>=r.h&&s.x+r.w<=size).sort((a,b)=>a.h-r.h-(b.h-r.h)||b.x-a.x)[0];if(!best){if(y+r.h>size)return null;best={x:0,y,h:r.h};shelves.push(best);y+=r.h;}out[r.i]={x:best.x,y:best.y,w:r.w,h:r.h};best.x+=r.w;}return out;};
 let lo=0,hi=size*32;if(!attempt(lo))throw Error("chart padding exceeds atlas");for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(attempt(mid))lo=mid;else hi=mid;}return {scale:lo,pad,size,rects:attempt(lo)};
}
