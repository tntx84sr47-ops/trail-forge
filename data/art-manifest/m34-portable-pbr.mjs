/** M3.4 portable authored procedural PBR. No runtime dependencies. Grade is appearance only. */
export const SURFACES=Object.freeze({
  "forged_iron": {
    "family": "metal",
    "base": [
      137,
      143,
      146
    ],
    "accent": [
      98,
      53,
      32
    ],
    "rough": 0.39,
    "metal": 1,
    "meters": 0.32,
    "relief": 0.00018
  },
  "polished_steel": {
    "family": "metal",
    "base": [
      191,
      196,
      202
    ],
    "accent": [
      113,
      66,
      39
    ],
    "rough": 0.23,
    "metal": 1,
    "meters": 0.32,
    "relief": 0.000075
  },
  "oak_endgrain": {
    "family": "wood",
    "base": [
      146,
      104,
      66
    ],
    "accent": [
      82,
      53,
      31
    ],
    "rough": 0.65,
    "metal": 0,
    "meters": 0.4,
    "relief": 0.00055
  },
  "oak_longgrain": {
    "family": "wood",
    "base": [
      151,
      107,
      62
    ],
    "accent": [
      82,
      53,
      31
    ],
    "rough": 0.63,
    "metal": 0,
    "meters": 0.6,
    "relief": 0.00065
  },
  "vegetable_leather": {
    "family": "leather",
    "base": [
      119,
      73,
      43
    ],
    "accent": [
      75,
      44,
      30
    ],
    "rough": 0.62,
    "metal": 0,
    "meters": 0.25,
    "relief": 0.00022
  },
  "waxed_leather": {
    "family": "leather",
    "base": [
      91,
      57,
      39
    ],
    "accent": [
      64,
      42,
      32
    ],
    "rough": 0.42,
    "metal": 0,
    "meters": 0.25,
    "relief": 0.00018
  },
  "linen": {
    "family": "textile",
    "base": [
      167,
      151,
      119
    ],
    "accent": [
      100,
      88,
      70
    ],
    "rough": 0.84,
    "metal": 0,
    "meters": 0.08,
    "relief": 0.00008
  },
  "wool": {
    "family": "textile",
    "base": [
      127,
      113,
      91
    ],
    "accent": [
      85,
      76,
      66
    ],
    "rough": 0.91,
    "metal": 0,
    "meters": 0.1,
    "relief": 0.00013
  },
  "limestone": {
    "family": "stone",
    "base": [
      164,
      157,
      139
    ],
    "accent": [
      99,
      101,
      84
    ],
    "rough": 0.83,
    "metal": 0,
    "meters": 0.65,
    "relief": 0.0017
  },
  "slate": {
    "family": "stone",
    "base": [
      90,
      102,
      111
    ],
    "accent": [
      65,
      78,
      77
    ],
    "rough": 0.72,
    "metal": 0,
    "meters": 0.55,
    "relief": 0.0012
  }
});
export function bakeMaterial(id,size=256,grade=2,seed=42,condition=1){
 const s=Object.hasOwn(SURFACES,id)?SURFACES[id]:null; if(!s||!Number.isFinite(condition)||condition<0||condition>1||!Number.isInteger(size)||size<32||size>1024||(size&(size-1))||![0,1,2,3,4].includes(grade)||!Number.isSafeInteger(seed))throw new Error("invalid material request");
 // Distinct deterministic material families do not share identical stain patterns.
 seed=(seed|0)^Array.from(id).reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),16777619),2166136261);
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), wrap=(x,n)=>((x%n)+n)%n, mix=(a,b,t)=>a+(b-a)*t;
 const smooth=t=>t*t*(3-2*t), byte=v=>Math.round(clamp(v)*255), tau=Math.PI*2;
 const hash=(x,y,k)=>{let n=Math.imul(x+11,374761393)^Math.imul(y+71,668265263)^Math.imul(seed+k,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
 function noise(u,v,nx,ny,k){const x=u*nx,y=v*ny,ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy),h=(i,j)=>hash(wrap(i,nx),wrap(j,ny),k);return mix(mix(h(ix,iy),h(ix+1,iy),a),mix(h(ix,iy+1),h(ix+1,iy+1),a),b);}
 const srgbToLin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 const linToSrgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 const base=s.base.map(x=>srgbToLin(x/255)),accent=s.accent.map(x=>srgbToLin(x/255)),wear=1-condition,craft=(4-grade)/4;
 // Owner tuning: modestly amplify mid-life patina; preserve both new and fully worn endpoints.
 const visibleWear=wear+(s.family==='metal'?.24:.32)*wear*(1-wear);
 // Keep feature frequencies fixed in metres; attenuate near Nyquist rather than enlarge pores.
 const band=(cycles)=>smooth(clamp((size/(2*cycles)-1)/2));
 const f64=band(64),f48=band(48),f32=band(32),f96=band(96);
 const albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),orm=new Uint8Array(albedo.length),heights=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=y*size+x,j=i*4,n=noise(u,v,5,5,1),m=noise(u,v,18,18,2),f=.5+(noise(u,v,64,64,3)-.5)*f64;
  let h=.5,variation=0,stain=0,r=s.rough,metal=s.metal,ao=1;
  if(s.family==="metal"){
   const scratch=Math.pow(Math.max(0,Math.sin(tau*(u*21+.11*noise(u,v,4,12,7)))),12)*band(21)*(.12+.48*craft+.4*visibleWear);
   const forged=id==='forged_iron',hammer=noise(u,v,14,17,8),micro=noise(u,v,36,36,11),cluster=n*.28+m*.45+micro*.27,oxide=smooth(clamp((cluster-(.83-visibleWear*(forged?.43:.36)-craft*.10))/.23));
   const abrasion=forged?(.11+.17*craft):(.025+.08*craft),brush=noise(u,v,40,5,12);
   // Preserve the previous corrosion envelope and metallic coverage exactly. Subdivide
   // the surface inside that envelope with resolution-filtered pits and hammer facets.
   const finePit=.5+(noise(u,v,96,96,14)-.5)*f96,cell=.5+(noise(u,v,48,48,15)-.5)*f48;
   const pit=oxide*(.35+.65*micro),microPit=oxide*(finePit-.5),facet=forged?(cell-.5)*(.06+.04*craft):(cell-.5)*.014;
   h=.48+abrasion*hammer+facet-.10*scratch-.09*pit-.12*microPit+.04*f;
   variation=(forged?.19:.09)*(hammer-.5)+.09*(brush-.5)-.09*scratch+.045*(cell-.5)-.035*microPit;
   stain=oxide*(.58+.34*micro+.09*(finePit-.5));metal=1-oxide;r=clamp(s.rough+.38*oxide+.11*visibleWear+.13*craft+.08*scratch+.035*microPit);ao=1-.09*scratch-.06*pit-.018*Math.max(0,microPit);
  }else if(s.family==="wood"){
   const end=id==='oak_endgrain',warp=noise(u,v,4,7,7),flow=noise(u,v,7,3,10);
   // Periodic long-axis meander with a local knot-shaped deflection; integer
   // ring winding preserves repeat boundaries. End grain uses an offset pith.
   const dx=Math.sin(tau*(u-.31))/tau,dy=Math.sin(tau*(v-.63))/tau;
   const knot=Math.exp(-((dx/.075)**2+(dy/.12)**2))*Math.sin(tau*(u-.31));
   const meander=.85*Math.sin(tau*v)+.32*Math.sin(2*tau*v+.7)+1.15*(warp-.5)+2.7*knot;
   const radial=end?Math.hypot(Math.sin(Math.PI*(u-.43)),Math.sin(Math.PI*(v-.56)))*7.5:u*18;
   const phase=radial+(end?.55*(warp-.5)+.38*(flow-.5):meander+.42*(flow-.5));
   const rings=Math.sin(tau*phase),vessel=.45+.55*noise(u,v,11,5,16),pore=Math.pow(Math.max(0,rings),10)*band(18)*vessel;
   const grain=.5+(noise(u,v,32,5,9)-.5)*f32,fibre=.5+(noise(u,v,64,8,17)-.5)*f64,contrast=.35+.65*flow;
   h=.51+.10*rings*contrast-.21*pore+.16*grain+.08*(fibre-.5);variation=.13*rings*contrast+.25*(grain-.5)+.12*(flow-.5)+.11*(fibre-.5);stain=(visibleWear*.7+craft*.3)*clamp((n-.35)*1.5)*.6;r=clamp(s.rough+.13*visibleWear+.12*craft+.12*pore);ao=1-.22*pore;
  }else if(s.family==="leather"){
   const waxed=id==='waxed_leather',grain=.5+(noise(u,v,48,48,7)-.5)*f48,crease=Math.pow(Math.max(0,Math.sin(tau*(u*5+v*3+.5*n))),12)*(.25+.75*visibleWear);
   // Periodic cellular leather grain: rounded islands, narrow channels, sparse pores.
   // Pore relief is an intrinsic manufacturing feature, not additional wear.
   const cells=32,px=u*cells+.35*(noise(u,v,7,9,18)-.5),py=v*cells+.35*(noise(u,v,9,7,19)-.5);
   const ix=Math.floor(px),iy=Math.floor(py);let d1=1e9,d2=1e9;
   for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++){
    const i=ix+xx,j=iy+yy,dx=px-i-.18-.64*hash(wrap(i,cells),wrap(j,cells),21),dy=py-j-.18-.64*hash(wrap(i,cells),wrap(j,cells),22),d=dx*dx+dy*dy;
    if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;
   }
   const channel=(1-smooth(clamp((Math.sqrt(d2)-Math.sqrt(d1))/.15)))*f32;
   const pore=(1-smooth(clamp(Math.sqrt(d1)/.16)))*f32;
   const ridge=(.5-channel)*f32,pebble=(waxed?.65:1)*(.12*ridge-.075*pore);
   h=.52+.24*grain-.13*crease+pebble;
   variation=.16*(grain-.5)+.14*(m-.5)+(waxed?.024:.045)*ridge-.018*pore;
   stain=(visibleWear*.8+craft*.2)*clamp((n-.38)*1.7)*.6;r=clamp(s.rough+.17*visibleWear+.10*craft+.12*crease);ao=1-.18*crease;
  }else if(s.family==="textile"){
   const linen=id==="linen",k=linen?24:16,a=Math.cos(tau*k*u),b=Math.cos(tau*k*v),phase=Math.cos(tau*k*u/2)*Math.cos(tau*k*v/2),thread=mix(Math.abs(a),Math.abs(b),.5+.5*phase),weave=(thread-.5)*band(k);
   // Preserve the original weave and wear response; add yarn twist and slubs.
   // Frequencies are integer-periodic and filtered against the target texel size.
   const alongU=noise(u,v,4,k,24)-.5,alongV=noise(u,v,k,4,25)-.5;
   const warpWeight=.5+.5*phase,slub=mix(alongU,alongV,warpWeight)*band(k);
   const twistU=Math.sin(tau*(u*k*3+v*k)),twistV=Math.sin(tau*(v*k*3-u*k));
   const twist=mix(twistU,twistV,warpWeight)*band(k*3);
   const fuzz=(noise(u,v,64,64,26)-.5)*f64;
   h=.52+.30*weave+.08*f+(linen?.10:.16)*slub+.035*twist+(linen?.018:.055)*fuzz;
   variation=.18*weave+(.06+.08*craft)*(n-.5)+.075*slub+.020*twist+(linen?.018:.045)*fuzz;
   stain=(visibleWear*.75+craft*.25)*clamp((m-.42)*2)*.5;r=clamp(s.rough+.04*visibleWear+.035*craft+.03*(1-weave));ao=1-.16*Math.max(0,-weave);
  }else {
   const layered=id==='slate',veins=Math.pow(Math.max(0,Math.cos(tau*(v*5+.35*noise(u,v,5,6,7)))),12),pores=smooth(clamp((noise(u,v,28,28,13)-.62)/.23))*band(28);
   // Intrinsic mineral structure independent of condition. Retain the established ORM/wear.
   const mineral=(noise(u,v,41,37,31)-.5)*band(41),crystal=(noise(u,v,79,83,32)-.5)*band(83);
   if(layered){
    const bend=.29*(noise(u,v,6,3,33)-.5)+.09*Math.sin(tau*u*2);
    const bedding=7*v+bend,lamina=Math.cos(tau*bedding),thin=Math.pow(Math.max(0,Math.cos(tau*(bedding*3+.24*noise(u,v,11,6,34)))),14)*band(21);
    const broken=.35+.65*noise(u,v,13,5,35),cleavage=(lamina*.085-.10*thin)*broken;
    const flake=(noise(u,v,37,12,36)-.5)*band(37);
    h=.28+.38*m+.19*f-.24*veins+cleavage+.10*flake+.035*crystal;
    variation=.24*(m-.5)+.14*(f-.5)-.11*veins+.065*lamina*broken-.085*thin*broken+.09*flake+.025*crystal;
   }else{
    // Rounded cavities of different size rather than uniformly scattered noise.
    const cells=24,px=u*cells+.24*(noise(u,v,8,8,33)-.5),py=v*cells+.24*(noise(u,v,8,8,34)-.5),ix=Math.floor(px),iy=Math.floor(py);
    let cavity=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const a=ix+dx,b=iy+dy,wx=wrap(a,cells),wy=wrap(b,cells);
     const x=px-a-.2-.6*hash(wx,wy,35),y=py-b-.2-.6*hash(wx,wy,36);
     const radius=.09+.24*hash(wx,wy,37),depth=.25+.75*hash(wx,wy,38);
     cavity=Math.max(cavity,(1-smooth(clamp(Math.hypot(x,y*1.25)/radius)))*depth);
    }
    cavity*=band(24);
    const fleck=smooth(clamp((mineral-.04)/.30))*band(41);
    h=.28+.38*m+.19*f-.18*pores-.20*cavity+.07*mineral+.055*crystal;
    variation=.24*(m-.5)+.14*(f-.5)-.12*pores-.11*cavity+.075*mineral+.045*fleck+.035*crystal;
   }
   stain=(visibleWear*.7+craft*.3)*clamp((n-.38)*1.5)*.7;r=clamp(s.rough+.09*visibleWear+.08*craft+.08*veins);ao=1-(layered?.18*veins:.18*pores);
  }
  heights[i]=h*s.relief;for(let c=0;c<3;c++)albedo[j+c]=byte(linToSrgb(clamp(mix(base[c],accent[c],stain)*(1+variation))));
  albedo[j+3]=255;orm[j]=byte(ao);orm[j+1]=byte(r);orm[j+2]=byte(metal);orm[j+3]=255;
 }
 const at=(x,y)=>heights[wrap(y,size)*size+wrap(x,size)],scale=size/(2*s.meters);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,dx=(at(x+1,y)-at(x-1,y))*scale,dy=(at(x,y+1)-at(x,y-1))*scale,l=Math.hypot(dx,dy,1);
  normal[i]=byte(.5-.5*dx/l);normal[i+1]=byte(.5-.5*dy/l);normal[i+2]=byte(.5+.5/l);normal[i+3]=255;
 }
 return {size,albedo,normal,orm};
}
