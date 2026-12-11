/** Sample only the lowest 6% of the neutral authored head (neck-side UVs).
 * The caller supplies decoded sRGB bytes, not lighting or screenshot pixels. */
export function neckUVSamples(head){
 const p=head.positions,u=head.uv;
 if(!p.length||p.length%3||u.length!==p.length/3*2)return [];
 let lo=Infinity,hi=-Infinity;
 for(let i=1;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);}
 if(!Number.isFinite(lo+hi)||hi<=lo)return [];
 const points=[],seen=new Set();
 for(let i=0;i<p.length/3;i++){
  if(p[3*i+1]>lo+(hi-lo)*.06)continue;
  const x=u[2*i],y=u[2*i+1];
  if(!Number.isFinite(x+y)||x<0||x>1||y<0||y>1)continue;
  const key=x.toFixed(5)+':'+y.toFixed(5);
  if(!seen.has(key)){seen.add(key);points.push([x,y]);}
 }
 return points;
}
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
export const srgbLinear=x=>{const v=x/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
export function sampleNeckColor(points,rgba,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||rgba.length!==width*height*4)return null;
 const colors=[],seen=new Set();
 for(const [u,v] of points){
  if(!Number.isFinite(u+v)||u<0||u>1||v<0||v>1)continue;
  const x=Math.round(u*(width-1)),y=Math.round((1-v)*(height-1));
  const index=y*width+x;
  if(seen.has(index))continue;seen.add(index);
  const i=index*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];
  if(rgba[i+3]<250||Math.max(r,g,b)<30||Math.min(r,g,b)>245)continue;
  colors.push([r,g,b]);
 }
 if(colors.length<12)return null;
 const rgb=[0,1,2].map(c=>median(colors.map(p=>p[c])));
 const mad=[0,1,2].map(c=>median(colors.map(p=>Math.abs(p[c]-rgb[c]))));
 if(Math.max(...mad)>35)return null;
 return {rgb,linear:rgb.map(srgbLinear),samples:colors.length,mad};
}
/** Keep relative vertex pigment. Bounded multipliers reject extreme mismatch. */
export function skinToneRatios(target,base){
 if(target.length!==3||base.length!==3||[...target,...base].some(x=>!Number.isFinite(x)||x<0||x>1)||base.some(x=>x<.015))return null;
 const q=target.map((x,i)=>x/base[i]);
 return q.some(x=>x<.45||x>2.2)?null:q;
}

/** Linear-light bilinear sampling at texel centers, matching clamp-to-edge UVs. */
export function sampleEdgeLinear(uv,rgba,width,height){
 if(width<2||height<2||rgba.length!==width*height*4||uv.some(p=>p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1)))return null;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 return uv.map(([u,v])=>{
  const x=clamp(u*width-.5,0,width-1),y=clamp((1-v)*height-.5,0,height-1),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1),a=x-x0,b=y-y0;
  return [0,1,2].map(c=>(srgbLinear(rgba[(y0*width+x0)*4+c])*(1-a)+srgbLinear(rgba[(y0*width+x1)*4+c])*a)*(1-b)+(srgbLinear(rgba[(y1*width+x0)*4+c])*(1-a)+srgbLinear(rgba[(y1*width+x1)*4+c])*a)*b);
 });
}
export function bridgeEdgeColors(base,edge,steps){
 if(base.length!==3||edge.length<12||[base,...edge].some(p=>p.length!==3||p.some(v=>!Number.isFinite(v)||v<0||v>1))||steps<3)return null;
 const out=[],n=edge.length;
 for(let i=0;i<=steps;i++){const t=i/steps,w=t*t*(3-2*t);for(let j=0;j<=n;j++)out.push(...base.map((c,k)=>c+(edge[j%n][k]-c)*w));}
 return out;
}
