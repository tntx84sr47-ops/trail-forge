// V11d.5 repeatable dry bark PBR, exposed sapwood patches are texture-only.
export function weatheredBarkField(u,v,seed=42){
 const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,sm=x=>{x=sat(x);return x*x*(3-2*x)},wrap=(x,n)=>(x%n+n)%n,tau=2*Math.PI;
 function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
 function noise(u,v,nx,ny,k){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap(x,nx),wrap(y,ny),k);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)}
 const broad=noise(u,v,5,4,1),warp=.085*(noise(u,v,5,3,2)-.5),grain=noise(u+warp,v,34,7,3),fine=noise(u,v,53,37,4),streak=noise(u+warp,v,19,3,5);
 const groove=(.5+.5*Math.cos(tau*(u*9+warp*9+.16*Math.sin(tau*v))))**8;
 const split=sm((.15-Math.abs(streak-.34))/.15)*sm((.68-broad)/.32);
 const exposed=sm((noise(u+warp,v,9,4,6)-.67)/.16)*sm((grain-.24)/.35),flake=sm((noise(u,v,14,11,7)-.58)/.34);
 const gain=.57+.37*broad+.20*grain+.13*fine-.22*groove-.24*split;
 const bark=[.205*gain,.122*gain,.066*gain],wood=[.32+.12*grain,.205+.08*grain,.097+.06*fine];
 const base=bark.map((x,i)=>sat(mix(x,wood[i],exposed*.86)));
 return {base,height:.38+.18*grain+.09*fine+.12*flake-.17*groove-.20*split-.13*exposed,rough:sat(.84+.08*split+.06*fine-.10*exposed),ao:sat(1-.23*groove-.25*split-.10*flake),exposed};
}
export function bakeWeatheredBark(size=128,seed=42){
 if(![64,128,256].includes(size)||!Number.isSafeInteger(seed))throw Error("invalid bark bake");
 const height=new Float64Array(size*size),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),byte=x=>Math.round(Math.max(0,Math.min(1,x))*255),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,wrap=(x,n)=>(x%n+n)%n;
 let exposed=0,rough=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,f=weatheredBarkField((x+.5)/size,(y+.5)/size,seed);height[i]=f.height;albedo.set([...f.base.map(v=>byte(srgb(v))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);exposed+=f.exposed;rough+=f.rough}
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.5*.012,dy=(at(x,y+1)-at(x,y-1))*size*.5*.012,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],4*(y*size+x))}
 return {kind:"weathered_bark",size,albedo,normal,orm,metrics:{meanExposedMask:exposed/(size*size),meanRoughness:rough/(size*size)}};
}
