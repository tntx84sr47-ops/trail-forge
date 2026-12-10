/** Age-specific silhouette corrections in existing rig-local metres.
 * Artistic pilot, not clinical growth estimates. No changes to joints, height,
 * contacts or socket transforms. The age clock is owned by hero-age-art. */
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const band=(y,lo,hi,edge)=>smooth((y-lo)/edge)*smooth((hi-y)/edge);
export function ageBodyWeights(age){
 const a=Number.isFinite(age)?Math.max(14,Math.min(42,age)):25;
 return [1-smooth((a-14)/11),smooth((a-25)/17)];
}
export function ageBodyWarp(part,stage,x,y,z){
 let wx=0,wz=0,mask=0;
 if(part==='torso'){
  mask=band(y,.18,.54,.085);
  // Keep waist, armhole and collar unchanged. Maturity broadens chest modestly.
  wx=stage==='child'?-.105:.055;wz=stage==='child'?-.075:.045;
 }else if(part==='arm'){
  mask=(band(y,-.51,-.39,.04)+band(y,-.21,-.085,.045));
  wx=stage==='child'?-.12:.075;wz=stage==='child'?-.105:.065;
 }else if(part==='leg'){
  mask=band(y,-.70,-.53,.05)+band(y,-.27,-.10,.055);
  wx=stage==='child'?-.075:.065;wz=stage==='child'?-.065:.055;
 }
 return [x*(1+wx*mask),y,z*(1+wz*mask)];
}
