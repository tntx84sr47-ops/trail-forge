// Bridge the existing M3.7 sample to M3.8 optical inputs without a second light clock.
// Approximate radiance of a horizontal diffuse bottom; not a real shadow or caustic lookup.
export function waterOpticsEnvironment(lighting,bottomAlbedo){
 if(!Array.isArray(bottomAlbedo)||bottomAlbedo.length!==3||bottomAlbedo.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error('invalid bottom albedo');
 const l=lighting,valid=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&x>=0);
 if(!l||![l.sun,l.moon,l.sky].every(x=>Number.isFinite(x)&&x>=0)||![l.skyColor,l.sunColor,l.moonColor,l.horizonColor].every(valid)||![l.sunDirection,l.moonDirection].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))throw Error('invalid lighting sample');
 const sun=l.sun*Math.max(0,l.sunDirection[1]),moon=l.moon*Math.max(0,l.moonDirection[1]);
 const bottom=bottomAlbedo.map((v,k)=>v*(l.sky*l.skyColor[k]+sun*l.sunColor[k]+moon*l.moonColor[k])/Math.PI);
 // Direction-independent sky fallback; host may supply real directional environment lookup later.
 const sky=l.skyColor.map(v=>v*l.sky);
 return {bottom,sky};
}
