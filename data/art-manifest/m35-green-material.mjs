// V10.13-ART original green vegetation textures; linear roughness/thickness.
const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,sm=x=>{x=sat(x);return x*x*(3-2*x);};
function hash(x,y,s){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(u,v,nx,ny,s){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),a),mix(hash(i,j+1,s),hash(i+1,j+1,s),a),b);}
export function greenField(kind,u,v,seed=42){
 if(!["grass","fern"].includes(kind)||![u,v].every(Number.isFinite)||!Number.isSafeInteger(seed))throw Error("invalid green field");
 const d=Math.abs(u-.5),mid=Math.exp(-d*47),grain=noise(u,v,kind==="grass"?48:25,kind==="grass"?7:34,seed),macro=noise(u,v,7,9,seed+1);
 const rib=kind==="fern"?Math.exp(-Math.abs(Math.sin((v-.26*d)*Math.PI*17))*13)*Math.exp(-d*.9):Math.exp(-Math.abs(Math.sin(u*Math.PI*22))*8);
 const edge=sm((d-.36)/.14),tip=sm((v-.83)/.17),dry=sm((macro-.69)/.28)*(.4+.6*edge)+.12*tip;
 const g=(.8+.32*macro+.11*grain)*(1-.22*edge);
 const green=(kind==="grass"?[.105,.225,.045]:[.065,.215,.036]).map((x,i)=>sat(mix(x*g,[.24,.19,.065][i],dry*.63)+mid*[.034,.049,.015][i]+rib*[.006,.014,.004][i]));
 return {base:green,height:.42+.16*mid+.045*rib+.035*grain,rough:sat(.67+.12*dry+.07*edge-.05*mid),thickness:sat(.28+.45*mid+.12*rib+.1*(1-v)),ao:1-.05*edge};
}
const byte=x=>Math.round(sat(x)*255),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function bakeGreen(kind,size=128,seed=42){
 if(!Number.isInteger(size)||size<32||size>512)throw Error("invalid green texture size");
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),thickness=new Uint8Array(albedo.length),h=new Float64Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,f=greenField(kind,(x+.5)/size,(y+.5)/size,seed);h[i]=f.height;albedo.set([...f.base.map(x=>byte(srgb(x))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);thickness.set([byte(f.thickness),byte(f.thickness),byte(f.thickness),255],i*4);}
 const at=(x,y)=>h[Math.max(0,Math.min(size-1,y))*size+Math.max(0,Math.min(size-1,x))];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.003,dy=(at(x,y+1)-at(x,y-1))*size*.003,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4);}
 return {kind,size,albedo,normal,orm,thickness};
}
