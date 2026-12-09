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
 if(s.family==="soil"){const clod=noise(u,v,23,7),crack=1-sm(clamp(cells(u,v,10,9)[1]/.08));h=.32+.30*m+.21*clod+.08*f-.12*crack;mask=clamp(.15+.55*n+.20*crack);variation=.28*(clod-.5);ao=1-.20*crack;r+=.08*(clod-.5);}
 else if(s.family==="gravel"){const [d,edge,t]=cells(u,v,17,9),stone=sm(clamp((edge-.015)/.18)),round=clamp(1-d*d*1.4);h=.14+.55*stone*round+.14*f;mask=clamp(.65*(1-stone)+.35*t);variation=.30*(t-.5)*stone;ao=.76+.24*stone;r+=.10*(t-.5);}
 else if(s.family==="sand"){const ripple=Math.sin(tau*(v*12+.25*Math.sin(tau*u)+.28*n));h=.43+.14*ripple+.14*m+.12*f;mask=.25+.26*n;variation=.13*(f-.5)+.05*ripple;ao=1-.05*(1-ripple)/2;}
 else {const [d,edge,t]=cells(u,v,7,12),crack=1-sm(clamp(edge/.10)),strata=Math.sin(tau*(v*9+u*2+.3*n));const moss=s.family==="moss"?sm(clamp((.6*n+.4*m-.37)/.24)):0;h=.35+.21*m+.12*f+.12*strata-.19*crack+.06*moss;mask=clamp(.16+.25*t+.28*crack+.65*moss);variation=.25*(m-.5)+.07*strata;ao=1-.26*crack;r+=.04*moss;}
 const localWet=wetness*(.55+.45*(1-clamp(h)));height[i]=h*s.relief;
 for(let c=0;c<3;c++)albedo[j+c]=byte(encode(clamp(mix(base[c],accent[c],mask)*(1+variation)*(1-.34*localWet))));
 albedo[j+3]=255;orm[j]=byte(ao);orm[j+1]=byte(clamp(r-.48*localWet,.22,1));orm[j+2]=0;orm[j+3]=255;
 }
 const at=(x,y)=>height[wrap(y,size)*size+wrap(x,size)],scale=size/(2*s.meters);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let j=(y*size+x)*4,dx=(at(x+1,y)-at(x-1,y))*scale,dy=(at(x,y+1)-at(x,y-1))*scale,l=Math.hypot(dx,dy,1);normal[j]=byte(.5-.5*dx/l);normal[j+1]=byte(.5-.5*dy/l);normal[j+2]=byte(.5+.5/l);normal[j+3]=255;}
 return {size,albedo,normal,orm};
}
