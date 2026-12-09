/** Original procedural contour study, not a source-authored hairline.
 * Head-local coordinates match the existing eye-anchored scalp. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function hairlineDistance(x,y,z,age=25){
 const front=smooth((z-.018)/.12),temple=smooth((Math.abs(x)-.045)/.045),mature=smooth((age-25)/17);
 const notch=.009*front*temple*(.35+.65*mature);
 const irregular=.0016*Math.sin(x*137+z*43)+.0009*Math.sin(x*251-z*61);
 return y-(.056+.054*clamp((z-.018)/.12)+notch+irregular);
}
/** Clip triangles to the implicit hairline rather than discarding every
 * triangle that straddles it. Interpolate all attributes at edge crossings. */
export function clipHairCap(positions,normals,uv,indices,age=25){
 const out={positions:[],normals:[],uv:[],indices:[],distance:[]};
 const vertex=i=>({p:positions.slice(i*3,i*3+3),n:normals.slice(i*3,i*3+3),uv:uv.slice(i*2,i*2+2),d:hairlineDistance(...positions.slice(i*3,i*3+3),age)});
 const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const intersect=(a,b)=>{const t=clamp(a.d/(a.d-b.d));return {p:lerp(a.p,b.p,t),n:lerp(a.n,b.n,t),uv:lerp(a.uv,b.uv,t),d:0};};
 for(let i=0;i<indices.length;i+=3){
  const tri=[vertex(indices[i]),vertex(indices[i+1]),vertex(indices[i+2])],poly=[];
  for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3];if(a.d>=0)poly.push(a);if((a.d<0&&b.d>0)||(a.d>0&&b.d<0))poly.push(intersect(a,b));}
  if(poly.length<3)continue;
  const start=out.positions.length/3;
  for(const v of poly){
   const l=Math.hypot(...v.n),n=l>1e-9?v.n.map(x=>x/l):[0,1,0];
   const lift=.0006+.0024*smooth(v.d/.012);
   out.positions.push(...v.p.map((x,k)=>x+n[k]*lift));out.normals.push(...n);out.uv.push(...v.uv);out.distance.push(v.d);
  }
  for(let j=1;j<poly.length-1;j++)out.indices.push(start,start+j,start+j+1);
 }
 return out;
}
export function hairlineTaper(distance){
 const f=smooth(distance/.018);
 return {length:.28+.72*f,width:.34+.66*f,lift:.48+.52*f};
}
export function hairLODCount(mode){return mode==='mid'?320:mode==='far'?0:620;}
