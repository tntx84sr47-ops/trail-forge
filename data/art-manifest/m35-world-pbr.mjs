// M3.5 original procedural world PBR; no third-party input or runtime deps.
export const WORLD_SURFACES=Object.freeze({
  "forest_loam": {
    "family": "soil",
    "base": [
      91,
      72,
      47
    ],
    "accent": [
      48,
      44,
      31
    ],
    "rough": 0.86,
    "meters": 1,
    "relief": 0.014
  },
  "trail_clay": {
    "family": "soil",
    "base": [
      151,
      111,
      75
    ],
    "accent": [
      96,
      68,
      47
    ],
    "rough": 0.78,
    "meters": 1.2,
    "relief": 0.007
  },
  "river_gravel": {
    "family": "gravel",
    "base": [
      132,
      122,
      105
    ],
    "accent": [
      77,
      84,
      78
    ],
    "rough": 0.83,
    "meters": 0.8,
    "relief": 0.018
  },
  "coastal_sand": {
    "family": "sand",
    "base": [
      181,
      164,
      126
    ],
    "accent": [
      132,
      116,
      84
    ],
    "rough": 0.91,
    "meters": 1.2,
    "relief": 0.004
  },
  "limestone_outcrop": {
    "family": "rock",
    "base": [
      148,
      145,
      130
    ],
    "accent": [
      79,
      86,
      74
    ],
    "rough": 0.88,
    "meters": 1.6,
    "relief": 0.032
  },
  "mossy_stone": {
    "family": "moss",
    "base": [
      119,
      120,
      105
    ],
    "accent": [
      53,
      78,
      42
    ],
    "rough": 0.89,
    "meters": 1.1,
    "relief": 0.021
  }
});
export function bakeWorldSurface(id,size=256,wetness=0,seed=42){
 const s=WORLD_SURFACES[id];
 if(!Object.hasOwn(WORLD_SURFACES,id)||!Number.isInteger(size)||size<32||size>1024||(size&(size-1))!==0||!Number.isFinite(wetness)||wetness<0||wetness>1||!Number.isSafeInteger(seed))throw new Error("invalid world surface request");
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,wrap=(x,n)=>((x%n)+n)%n,sm=x=>x*x*(3-2*x),byte=x=>Math.round(clamp(x)*255),tau=2*Math.PI;
 const hash=(x,y,k)=>{let h=Math.imul(x+13,374761393)^Math.imul(y+79,668265263)^Math.imul((seed|0)+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
 function noise(u,v,n,k){let x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y),a=sm(x-ix),b=sm(y-iy);const h=(i,j)=>hash(wrap(i,n),wrap(j,n),k);return mix(mix(h(ix,iy),h(ix+1,iy),a),mix(h(ix,iy+1),h(ix+1,iy+1),a),b);}
 function cells(u,v,n,k){let x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y),d1=Infinity,d2=Infinity,t=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){let cx=ix+i,cy=iy+j,hx=wrap(cx,n),hy=wrap(cy,n),dx=cx+.15+.7*hash(hx,hy,k)-x,dy=cy+.15+.7*hash(hx,hy,k+1)-y,d=dx*dx+dy*dy;if(d<d1){d2=d1;d1=d;t=hash(hx,hy,k+2);}else if(d<d2)d2=d;}return [Math.sqrt(d1),Math.sqrt(d2)-Math.sqrt(d1),t];}
 const srgb=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,encode=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const base=s.base.map(v=>srgb(v/255)),accent=s.accent.map(v=>srgb(v/255)),albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),height=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let u=x/size,v=y/size,i=y*size+x,j=i*4,n=noise(u,v,4,1),m=noise(u,v,11,2),f=noise(u,v,Math.min(64,size/4),3),h=0,mask=0,ao=1,r=s.rough,variation=0;
 const U=u+.065*(noise(u,v,6,21)-.5),V=v+.065*(noise(u,v,6,22)-.5);
 const macro=noise(u,v,3,23),grain=noise(u,v,Math.min(96,size/2),24);
 if(s.family==="soil"){
  const clod=noise(U,V,27,7),fine=noise(u,v,Math.min(96,size/2),8),edge=cells(U,V,10,9)[1];
  const dryClay=id==="trail_clay",crack=(1-sm(clamp(edge/.065)))*sm(clamp((macro-.39)/.25))*(dryClay?.9:.10);
  const [d,,t]=cells(U,V,32,31),fragment=(1-sm(clamp((d-.08)/.18)))*sm(clamp((t-.52)/.25));
  h=.30+.22*m+.25*clod+.15*fine+.06*fragment-.10*crack;
  mask=clamp(.12+.52*n+.20*crack+.19*fragment);variation=.32*(clod-.5)+.18*(fine-.5)+(dryClay?-.08:.24)*fragment;ao=1-.16*crack-.08*fragment;r+=.10*(clod-.5);
 }else if(s.family==="gravel"){
  const [d,,t]=cells(U,V,17,9),radius=.23+.19*t,stone=1-sm(clamp((d-radius*.66)/(radius*.34))),round=clamp(1-d*d/(radius*radius));
  const [sd,,st]=cells(U,V,39,41),small=(1-sm(clamp((sd-.12)/.15)))*(.35+.65*st)*(1-stone);
  h=.15+.47*stone*round+.16*small+.10*grain;mask=clamp(.60*(1-stone)+.32*t-.18*small);variation=.40*(t-.5)*stone+.15*(grain-.5);ao=.86+.14*stone-.06*small;r+=.12*(t-.5)*stone;
 }else if(s.family==="sand"){
  const ripple=Math.sin(tau*(v*12+.32*Math.sin(tau*u)+.35*n+.11*m));
  h=.42+.16*ripple+.09*m+.15*grain;mask=.18+.31*n;variation=.14*(grain-.5)+.07*ripple;ao=1-.04*(1-ripple)/2;
 }else {
  const strata=Math.sin(tau*(V*9+U*2+.38*n)),fracture=Math.pow(Math.max(0,Math.cos(tau*(V*4+U*2+.40*m))),22)*sm(clamp((macro-.30)/.32));
  const [,,t]=cells(U,V,9,12),moss=s.family==="moss"?sm(clamp((.55*n+.30*m+.15*f-.39)/.22)):0;
  h=.34+.22*m+.13*f+.14*strata-.20*fracture+.10*moss+.08*grain;
  mask=clamp(.13+.15*t+.25*fracture+.70*moss);variation=.27*(m-.5)+.10*strata+.13*(grain-.5);ao=1-.22*fracture-.04*moss;r+=.06*moss;
 }
 const localWet=wetness*(.55+.45*(1-clamp(h)));height[i]=h*s.relief;
 for(let c=0;c<3;c++)albedo[j+c]=byte(encode(clamp(mix(base[c],accent[c],mask)*(1+variation)*(1-.34*localWet))));
 albedo[j+3]=255;orm[j]=byte(ao);orm[j+1]=byte(clamp(r-.30*localWet,.22,1));orm[j+2]=0;orm[j+3]=255;
 }
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)],scale=size/(2*s.meters);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let j=(y*size+x)*4,dx=(at(x+1,y)-at(x-1,y))*scale,dy=(at(x,y+1)-at(x,y-1))*scale,l=Math.hypot(dx,dy,1);normal[j]=byte(.5-.5*dx/l);normal[j+1]=byte(.5-.5*dy/l);normal[j+2]=byte(.5+.5/l);normal[j+3]=255;}
 return {size,albedo,normal,orm};
}
