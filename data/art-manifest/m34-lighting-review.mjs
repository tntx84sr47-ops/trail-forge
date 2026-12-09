/** Offline linear-light GGX reference for material review, not a Godot renderer.
 * Relative scene-light units, fixed exposure across lighting presets.
 */
export const REVIEW_LIGHTS=Object.freeze({
 dawn:{direction:[-.85,.2,.48],rgb:[1,.62,.35],power:2.1,sky:[.39,.49,.72],ambient:.24},
 noon:{direction:[-.25,.85,.46],rgb:[1,.95,.83],power:3.2,sky:[.52,.68,1],ambient:.35},
 dusk:{direction:[.85,.15,.44],rgb:[1,.39,.16],power:2.0,sky:[.35,.44,.75],ambient:.20},
 overcast:{direction:[-.35,.65,.67],rgb:[.76,.85,1],power:.55,sky:[.78,.85,1],ambient:.72},
 fire:{direction:[-.75,-.35,.56],rgb:[1,.35,.075],power:2.2,sky:[.28,.39,.62],ambient:.075}
});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const l=Math.hypot(...a);if(!(l>0))throw Error('zero vector');return a.map(v=>v/l);};
export const linearSRGB=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
export const displaySRGB=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function shadeMaterial({base,normal,view=[0,0,1],roughness,metallic,ao=1},light){
 if(![...base,...normal,...view,roughness,metallic,ao,...light.direction,...light.rgb,...light.sky,light.power,light.ambient].every(Number.isFinite)||base.some(v=>v<0||v>1)||[roughness,metallic,ao].some(v=>v<0||v>1))throw Error('invalid shading input');
 const N=norm(normal),V=norm(view),L=norm(light.direction),sum=L.map((v,i)=>v+V[i]),H=Math.hypot(...sum)>1e-10?norm(sum):N;
 const nv=Math.max(1e-5,dot(N,V)),nl=Math.max(0,dot(N,L)),nh=clamp(dot(N,H)),vh=clamp(dot(V,H));
 const alpha=Math.max(.045,roughness)**2,a2=alpha*alpha,den=nh*nh*(a2-1)+1,D=a2/(Math.PI*den*den);
 const G1=x=>2*x/(x+Math.sqrt(a2+(1-a2)*x*x)),G=G1(nv)*G1(nl);
 const skyFacing=.45+.55*clamp(N[1]*.5+.5),fresnel=(1-vh)**5;
 const reflected=N.map((n,i)=>2*nv*n-V[i]),skyReflection=.5+.5*clamp(reflected[1]*.5+.5),envFacing=skyReflection*(1-roughness*.6)+.75*roughness*.6;
 return base.map((c,i)=>{
  const f0=.04*(1-metallic)+c*metallic,F=f0+(1-f0)*fresnel;
  const diffuse=(1-F)*(1-metallic)*c/Math.PI,spec=D*G*F/(4*Math.max(nv*nl,1e-6));
  // Ambient is a simple environment proxy, not prefiltered IBL. AO affects ambient only.
  const ambient=light.sky[i]*light.ambient*ao*(skyFacing*(1-metallic)*c+envFacing*f0*(.60+.40*(1-roughness)));
  return (diffuse+spec)*nl*light.rgb[i]*light.power+ambient;
 });
}
export function toneReview(rgb,exposure=1){
 if(!Number.isFinite(exposure)||exposure<=0||rgb.some(v=>!Number.isFinite(v)||v<0))throw Error('invalid exposure');
 return rgb.map(v=>{const x=v*exposure;return Math.round(255*clamp(displaySRGB(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)))));});
}
export function reviewSwatch(maps,light,size=96,exposure=1){
 const n=maps.size;if(!Number.isInteger(n)||n<1||!Number.isInteger(size)||size<8||size>256)throw Error('invalid swatch dimensions');
 for(const k of ['albedo','normal','orm'])if(maps[k]?.length!==n*n*4)throw Error('invalid map');
 const out=new Uint8Array(size*size*3);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const px=(x+.5-size/2)/(size*.46),py=(size/2-y-.5)/(size*.46),r=px*px+py*py,i=(y*size+x)*3;
  if(r>=1){out.set([36,37,39],i);continue;}
  const pz=Math.sqrt(1-r),N=[px,py,pz],T=norm([pz,0,-px]),B=[N[1]*T[2]-N[2]*T[1],N[2]*T[0]-N[0]*T[2],N[0]*T[1]-N[1]*T[0]];
  const u=(Math.atan2(px,pz)/(2*Math.PI)+.5)*2,v=(.5-Math.asin(py)/Math.PI)*2;
  const k=(Math.floor((v-Math.floor(v))*n)*n+Math.floor((u-Math.floor(u))*n))*4;
  const mn=maps.normal.subarray(k,k+3),a=mn[0]/127.5-1,b=mn[1]/127.5-1,c=mn[2]/127.5-1;
  const normal=norm(N.map((v,j)=>v*c+T[j]*a-B[j]*b));
  const base=Array.from(maps.albedo.subarray(k,k+3),v=>linearSRGB(v/255)),rgb=shadeMaterial({base,normal,roughness:maps.orm[k+1]/255,metallic:maps.orm[k+2]/255,ao:maps.orm[k]/255},light);
  out.set(toneReview(rgb,exposure),i);
 }
 return out;
}
