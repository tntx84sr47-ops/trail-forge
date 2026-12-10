// V11c.7 original periodic limestone PBR: pores, mineral seams, moss and dampness. No runtime dependencies.
export function limestoneField(u,v,seed=42,damp=0){
 const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,sm=x=>{x=sat(x);return x*x*(3-2*x)},tau=2*Math.PI,wrap=(x,n)=>(x%n+n)%n;
 const hash=(x,y,k)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
 function noise(u,v,n,k){const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap(x,n),wrap(y,n),k);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)}
 const n=noise(u,v,4,1),medium=noise(u,v,12,2),fine=noise(u,v,37,3),micro=noise(u,v,79,4);
 const warp=noise(u,v,5,5),warp2=noise(u,v,7,6);
 const strata=.5+.5*Math.sin(tau*(u*2+v*3+.18*warp+.06*warp2));
 const vein=sm((strata-.92)/.08)*(.35+.65*medium);
 const cracks=sm((.075-Math.abs(noise(u+.06*warp2,v+.04*warp,9,7)-.48))/.075)*sm((medium-.28)/.4);
 const pores=sm((.31-fine)/.27)*(.5+.5*micro);
 const moss=sm((.58*n+.42*medium-.58)/.19)*sm((fine-.2)/.55);
 const lichen=sm((noise(u,v,17,8)-.66)/.24)*sm((.65-n)/.3)*(1-moss);
 const wet=sat(damp)*(.35+.65*noise(u,v,6,9));
 const gain=.77+.32*n+.16*medium+.11*micro+.14*vein-.26*pores-.17*cracks;
 const mineral=[.46*gain,.426*gain,.359*gain],mossColor=[.103+.075*fine,.15+.10*fine,.037+.045*fine],lichenColor=[.30,.33,.21];
 const base=mineral.map((x,i)=>sat(mix(mix(x,lichenColor[i],lichen*.65),mossColor[i],moss*.83)*(1-.30*wet)));
 return {height:.42+.22*n+.17*medium+.10*fine+.045*micro+.085*vein-.19*pores-.10*cracks+.11*moss,base,rough:sat(mix(.79+.11*pores+.04*moss+.035*micro,.43+.09*moss,wet)),ao:sat(1-.25*pores-.16*cracks-.09*moss),moss,lichen,wet,pores,cracks};
}
export function bakeLimestone(size=128,seed=42,damp=0){
 if(![64,128,256].includes(size)||!Number.isSafeInteger(seed)||!Number.isFinite(damp)||damp<0||damp>1)throw Error("invalid limestone bake");
 const height=new Float64Array(size*size),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),mask=new Uint8Array(albedo.length);
 const clamp=x=>Math.max(0,Math.min(1,x)),byte=x=>Math.round(clamp(x)*255),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,wrap=(x,n)=>(x%n+n)%n;
 let moss=0,lichen=0,rough=0,lum=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,f=limestoneField((x+.5)/size,(y+.5)/size,seed,damp);height[i]=f.height;albedo.set([...f.base.map(v=>byte(srgb(v))),255],i*4);orm.set([byte(f.ao),byte(f.rough),0,255],i*4);mask.set([byte(f.moss),byte(f.lichen),byte(f.wet),255],i*4);moss+=f.moss;lichen+=f.lichen;rough+=f.rough;lum+=f.base[0]*.2126+f.base[1]*.7152+f.base[2]*.0722}
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.5*.012,dy=(at(x,y+1)-at(x,y-1))*size*.5*.012,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],(y*size+x)*4)}
 const n=size*size;return {size,albedo,normal,orm,mask,metrics:{meanMoss:moss/n,meanLichen:lichen/n,meanRoughness:rough/n,meanLinearLuminance:lum/n}};
}
