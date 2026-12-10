// V10.12-ART approximate two-sided vegetation response, not a production BRDF.
const sat=x=>Math.max(0,Math.min(1,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>a.map(x=>x/Math.hypot(...a));
export function plantLight(base,normal,light,view,uv,kind="fern",wet=0){
 if(!["grass","fern"].includes(kind)||![base,normal,light,view].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||!Array.isArray(uv)||uv.length!==2||!uv.every(Number.isFinite)||!Number.isFinite(wet)||wet<0||wet>1||[normal,light,view].some(a=>Math.hypot(...a)<1e-12))throw Error("invalid plant lighting");
 let n=unit(normal);const l=unit(light),v=unit(view);if(dot(n,v)<0)n=n.map(x=>-x);
 const front=sat(dot(n,l)),back=sat(-dot(n,l)),u=uv[0],t=uv[1];
 const vein=Math.exp(-Math.abs(u-.5)*40),grain=.93+.07*Math.sin(t*87+u*21)*Math.sin(u*59);
 const ribs=kind==="fern"?.045*Math.sin((t-.28*Math.abs(u-.5))*110):0;
 const thickness=sat(.31+.35*vein+.12*(1-t)),transmission=back*(1-thickness)*.38;
 const rough=.69-.22*wet,spec=.035*(1-rough)*Math.max(0,dot(n,unit(l.map((x,i)=>x+v[i]+(i===1?1e-8:0)))))**(8+28*(1-rough));
 return base.map((x,i)=>sat(x*grain*(1-.22*wet)*(.32+.73*front+transmission*[.90,1.45,.48][i])*(1+ribs)+vein*.013+spec));
}
