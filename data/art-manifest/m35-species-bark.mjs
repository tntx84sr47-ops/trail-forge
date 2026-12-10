// V10.17-ART bark surface library. Original procedural periodic fields.
const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,tau=2*Math.PI,mod=(x,n)=>((x%n)+n)%n,sm=x=>{x=sat(x);return x*x*(3-2*x);};
function hash(x,y,s){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(u,v,nx,ny,s){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(mod(x,nx),mod(y,ny),s);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b);}
export const BARK_FORMS=["oak","birch","spruce","acacia","deadwood"];
export function barkField(kind,u,v,seed=42){
 if(!BARK_FORMS.includes(kind)||![u,v].every(Number.isFinite)||!Number.isSafeInteger(seed))throw Error("invalid bark field");
 const n=(a,b,k)=>noise(u,v,a,b,seed+k),g=n(11,6,1),f=n(89,53,2),coarse=n(6,8,3);
 const ridge=Math.abs(Math.sin(tau*(u*(kind==="oak"?13:kind==="acacia"?20:11)+.29*g+.13*Math.sin(tau*v*2))));
 const crack=1-sm(ridge/.29),plate=sm((n(23,31,4)-.44)/.25),lenticel=sm((n(12,67,5)-.67)/.18),scar=sm((coarse-.63)/.25);
 let base,height,rough;
 if(kind==="birch"){const dark=Math.max(lenticel*.9,scar*.72);base=[.68,.64,.55].map(x=>mix(x*(.86+.16*f),.035,dark));height=.43+.035*f-.075*lenticel-.065*scar;rough=.73+.15*scar;}
 else{const c={oak:[.23,.14,.078],spruce:[.21,.105,.052],acacia:[.29,.19,.102],deadwood:[.27,.23,.18]}[kind],groove=kind==="spruce"?Math.max(crack*.55,1-plate):crack;
  base=c.map(x=>x*(.72+.35*g+.13*f)*(1-.49*groove));height=.35+.20*(1-groove)+.11*f+.08*plate;rough=.83+.12*groove;
  if(kind==="deadwood"){const moss=sm((coarse-.46)/.27)*.65;base=base.map((x,i)=>mix(x,[.085,.14,.037][i],moss));height+=.05*moss;}
 }
 return {base,height,rough:sat(rough),ao:1-.20*crack};
}
export function bakeSpeciesBark(kind,size=128,seed=42){
 if(!Number.isInteger(size)||size<32||size>512)throw Error("invalid size");
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),h=new Float64Array(size*size),byte=x=>Math.round(sat(x)*255),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,f=barkField(kind,(x+.5)/size,(y+.5)/size,seed);h[i]=f.height;albedo.set([...f.base.map(x=>byte(srgb(x))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);}
 const at=(x,y)=>h[mod(y,size)*size+mod(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.012,dy=(at(x,y+1)-at(x,y-1))*size*.012,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4);}
 return {kind,size,albedo,normal,orm};
}
