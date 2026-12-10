// V11d.7 local decay staining and procedural soil/moss for diagnostic close-up only.
export function bakeDecayRim(base,leaf){
 if(base.size!==128||leaf.holeLoops.length!==2)throw Error("near perforated leaf required");
 const albedo=base.albedo.slice(),orm=base.orm.slice(),normal=base.normal.slice(),size=base.size,segments=[];
 for(const loop of leaf.holeLoops)for(let j=0;j<loop.length;j++){const a=loop[j],b=loop[(j+1)%loop.length];segments.push([leaf.uv.slice(a*2,a*2+2),leaf.uv.slice(b*2,b*2+2)])}
 const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=sat(x);return x*x*(3-2*x)},linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 let darkened=0,meanMask=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=(x+.5)/size,v=(y+.5)/size;
 const d=Math.min(...segments.map(([a,b])=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((u-a[0])*dx+(v-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)}));
 const w=.018+.012*(.5+.5*Math.sin(u*79+v*61)),mask=1-smooth(d/w),i=4*(y*size+x);if(mask>.01)darkened++;meanMask+=mask;
 for(let k=0;k<3;k++)albedo[i+k]=Math.round(srgb(linear(albedo[i+k]/255)*(1-mask*[.53,.64,.68][k]))*255);
 orm[i]=Math.round(orm[i]*(1-.15*mask));orm[i+1]=Math.round(orm[i+1]+(255-orm[i+1])*.6*mask);
 }
 return {size,albedo,normal,orm,kind:"decay_rim",metrics:{darkened,meanMask:meanMask/(size*size)}};
}
export function bakeLoam(size=128,seed=42){
 if(![64,128].includes(size)||!Number.isSafeInteger(seed))throw Error("bad loam");
 const sat=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=sat(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,wrap=(x,n)=>(x%n+n)%n,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,byte=x=>Math.round(sat(x)*255);
 function hash(x,y,k){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
 function noise(u,v,n,k){const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=sm(x-i),b=sm(y-j),h=(x,y)=>hash(wrap(x,n),wrap(y,n),k);return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)}
 const height=new Float64Array(size*size),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length);
 let mossMean=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=(x+.5)/size,v=(y+.5)/size,i=y*size+x,n=noise(u,v,5,1),mid=noise(u,v,17,2),fine=noise(u,v,53,3),grain=hash(x,y,7),moss=sm((.65*n+.35*mid-.61)/.23)*sm((fine-.2)/.6),g=.55+.40*n+.24*mid+.22*fine+.09*grain;
 const base=[.105*g,.062*g,.032*g].map((a,j)=>mix(a,[.075,.115,.028][j]*(.7+.5*fine),moss*.85));height[i]=.26*n+.33*mid+.26*fine+.07*grain+.11*moss;albedo.set([...base.map(v=>byte(srgb(v))),255],i*4);orm.set([byte(.82+.14*mid),byte(.85+.10*fine),0,255],i*4);mossMean+=moss}
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(at(x+1,y)-at(x-1,y))*size*.5*.012,dy=(at(x,y+1)-at(x,y-1))*size*.5*.012,l=Math.hypot(dx,dy,1);normal.set([byte(.5-.5*dx/l),byte(.5-.5*dy/l),byte(.5+.5/l),255],4*(y*size+x))}
 return {size,albedo,normal,orm,kind:"loam_moss",metrics:{mossMean:mossMean/(size*size)}};
}
