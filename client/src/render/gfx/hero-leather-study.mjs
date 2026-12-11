/** Tileable leather micrograin, authored procedural study, not scanned leather. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),frac=x=>x-Math.floor(x);
function noise(u,v,n){const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=frac(x),b=frac(y),s=a*a*(3-2*a),t=b*b*(3-2*b);const h=(x,y)=>{const k=((x%n)+n)%n,l=((y%n)+n)%n;return frac(Math.sin(k*127.1+l*311.7+19.7)*43758.5453123);};return (1-t)*(h(i,j)*(1-s)+h(i+1,j)*s)+t*(h(i,j+1)*(1-s)+h(i+1,j+1)*s);}
export function leatherSample(u,v){const broad=noise(u,v,6),grain=noise(u,v,37),fine=noise(u,v,79),pore=Math.max(0,(fine-.68)/.32)**2;return {height:.28*(grain-.5)-.32*pore+.10*(fine-.5),tone:clamp(.91+.11*broad+.035*grain-.04*pore,.8,1),rough:clamp(.67+.13*broad+.08*grain+.04*pore,.65,.92)};}
export function leatherMaps(size=128){if(![64,128,256].includes(size))throw Error('invalid leather size');const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),roughness=new Uint8Array(albedo.length),step=1/size,byte=x=>Math.round(clamp(x)*255);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=(x+.5)*step,v=(y+.5)*step,s=leatherSample(u,v),i=(y*size+x)*4,dx=.55*(leatherSample(u+step,v).height-leatherSample(u-step,v).height),dy=.55*(leatherSample(u,v+step).height-leatherSample(u,v-step).height),l=Math.hypot(dx,dy,1);albedo.set([byte(s.tone),byte(s.tone),byte(s.tone),255],i);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],i);roughness.set([byte(s.rough),byte(s.rough),byte(s.rough),255],i);}
 return {size,albedo,normal,roughness};
}
export function bootShaftAge(age,y){const a=Number.isFinite(age)?clamp(age,14,42):25,t=clamp((y-.105)/.06),m=t*t*(3-2*t);return 1+m*(a<25?-.045*(25-a)/11:.025*(a-25)/17);}
