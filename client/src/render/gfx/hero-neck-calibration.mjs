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
