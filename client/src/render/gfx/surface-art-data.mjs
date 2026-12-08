/** Deterministic, periodic CPU PBR surface tiles. No DOM or Three.js. */
export const MATERIALS={
  "timber": {
    "base": [
      129,
      93,
      58
    ],
    "rough": 0.83,
    "metal": 0,
    "wet": 0.36,
    "relief": 0.29,
    "decay": [
      72,
      91,
      56
    ]
  },
  "stone": {
    "base": [
      139,
      139,
      128
    ],
    "rough": 0.9,
    "metal": 0,
    "wet": 0.49,
    "relief": 0.42,
    "decay": [
      80,
      100,
      63
    ]
  },
  "plaster": {
    "base": [
      205,
      194,
      163
    ],
    "rough": 0.92,
    "metal": 0,
    "wet": 0.58,
    "relief": 0.22,
    "decay": [
      119,
      118,
      99
    ]
  },
  "iron": {
    "base": [
      94,
      100,
      104
    ],
    "rough": 0.53,
    "metal": 0.82,
    "wet": 0.33,
    "relief": 0.11,
    "decay": [
      140,
      76,
      42
    ]
  },
  "cloth": {
    "base": [
      147,
      123,
      88
    ],
    "rough": 0.96,
    "metal": 0,
    "wet": 0.72,
    "relief": 0.18,
    "decay": [
      83,
      73,
      55
    ]
  },
  "leather": {
    "base": [
      115,
      76,
      49
    ],
    "rough": 0.74,
    "metal": 0,
    "wet": 0.39,
    "relief": 0.2,
    "decay": [
      72,
      49,
      33
    ]
  },
  "slate": {
    "base": [
      90,
      101,
      106
    ],
    "rough": 0.81,
    "metal": 0,
    "wet": 0.37,
    "relief": 0.32,
    "decay": [
      74,
      95,
      63
    ]
  },
  "thatch": {
    "base": [
      161,
      139,
      82
    ],
    "rough": 0.97,
    "metal": 0,
    "wet": 0.7,
    "relief": 0.35,
    "decay": [
      77,
      89,
      53
    ]
  }
};
function clamp(x,a=0,b=1){return Math.min(b,Math.max(a,Number.isFinite(x)?x:a));}

function wrap(x,n){return ((x%n)+n)%n;}

function gridHash(x,y,seed){let n=Math.imul(x+101,374761393)^Math.imul(y+313,668265263)^Math.imul(seed+1,2246822519);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}

function smooth(t){return t*t*(3-2*t);}

function noise(u,v,nx,ny,seed){const x=u*nx,y=v*ny,ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy);const h=(x,y)=>gridHash(wrap(x,nx),wrap(y,ny),seed);return (h(ix,iy)*(1-a)+h(ix+1,iy)*a)*(1-b)+(h(ix,iy+1)*(1-a)+h(ix+1,iy+1)*a)*b;}

function fract(x){return x-Math.floor(x);}

function field(kind,u,v,seed){u=wrap(u,1);v=wrap(v,1);const broad=noise(u,v,4,4,seed),fine=noise(u,v,32,32,seed+17),medium=noise(u,v,12,12,seed+9);let height=.5,pattern=0;
 switch(kind){
 case 'timber':{const warp=noise(u,v,4,8,seed+2);const g=Math.sin(2*Math.PI*(u*22+warp*.9));const split=Math.pow(Math.max(0,Math.cos(2*Math.PI*(u*5+warp*.14))),18);height=.53+.13*g+.09*fine-.18*split;pattern=.06*g-.14*split+.13*(broad-.5);break;}
 case 'stone':height=.30+.45*medium+.16*fine;pattern=.20*(medium-.5)+.11*(fine-.5);break;
 case 'plaster':height=.46+.12*medium+.16*fine;pattern=.15*(broad-.5)+.07*(fine-.5);break;
 case 'iron':{const lines=Math.sin(2*Math.PI*(v*46));height=.46+.10*fine+.03*lines;pattern=.09*(medium-.5)+.025*lines;break;}
 case 'cloth':{const a=Math.sin(2*Math.PI*u*24),b=Math.sin(2*Math.PI*v*24);height=.5+.13*a*b+.06*fine;pattern=.075*a*b+.07*(medium-.5);break;}
 case 'leather':height=.41+.18*medium+.13*fine;pattern=.15*(broad-.5)+.06*(fine-.5);break;
 case 'slate':{const seam=Math.pow(Math.max(0,Math.cos(2*Math.PI*(v*6+.07*noise(u,v,8,4,seed)))),16);height=.52+.16*medium-.21*seam;pattern=.13*(medium-.5)-.15*seam;break;}
 case 'thatch':{const strand=Math.sin(2*Math.PI*(u*34+.40*noise(u,v,5,5,seed)));height=.51+.18*strand+.09*fine;pattern=.10*strand+.15*(broad-.5);break;}
 default:throw Error('unknown material '+kind);
 }return {height:clamp(height),pattern,weather:clamp((broad*.7+medium*.3-.42)*2.3)};}

export function bakeSurface(kind,size=128,seed=42,age=0){
 const spec=MATERIALS[kind];if(!spec)throw Error('unknown material '+kind);
 if(!Number.isInteger(size)||size<16||size>256||(size&(size-1)))throw Error('size must be power of two 16..256');
 age=clamp(age);seed=Number.isFinite(seed)?Math.floor(seed):42;
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4),orm=new Uint8Array(size*size*4),heights=new Float32Array(size*size);
 const byte=x=>Math.round(clamp(x,0,255));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,k=i*4;const f=field(kind,x/size,y/size,seed);heights[i]=f.height;const wear=age*f.weather*.62;
 for(let c=0;c<3;c++)albedo[k+c]=byte(spec.base[c]*(1+f.pattern)*(1-wear)+spec.decay[c]*wear);
 albedo[k+3]=255;orm[k]=byte(255*(.82+.18*f.height));orm[k+1]=byte(255*clamp(spec.rough+wear*.1+f.pattern*.16));orm[k+2]=byte(255*spec.metal*(1-wear));orm[k+3]=255;}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const k=(y*size+x)*4,at=(x,y)=>heights[wrap(y,size)*size+wrap(x,size)];const dx=(at(x+1,y)-at(x-1,y))*spec.relief*2,dy=(at(x,y+1)-at(x,y-1))*spec.relief*2;const l=Math.hypot(dx,dy,1);normal[k]=byte(127.5*(1-dx/l));normal[k+1]=byte(127.5*(1-dy/l));normal[k+2]=byte(127.5*(1+1/l));normal[k+3]=255;}
 return {albedo,normal,orm,size};
}

export function weatherResponse(kind,wet,exposure=1){const s=MATERIALS[kind];if(!s)throw Error('unknown material '+kind);const w=clamp(wet)*clamp(exposure);return {roughness:s.rough+(s.wet-s.rough)*w,brightness:1-w*(kind==='iron'?.06:kind==='stone'?.18:.25),normalStrength:1-w*.23};}
