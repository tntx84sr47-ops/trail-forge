/** Garment-local construction masks: dimensions in metres, not baked image pixels.
 * Collar, placket, buttons, cuff bands, side seams and localized wear.
 * Continuous masks follow the existing rest vertices and therefore skinning. */
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const band=(v,lo,hi,edge)=>smooth((v-lo)/edge)*smooth((hi-v)/edge);
const ridge=(v,w)=>Math.exp(-((v/w)**2));
export function garmentConstruction(part,x,y,z){
 const theta=Math.atan2(z,x),front=smooth((z-.035)/.055),side=Math.abs(Math.cos(theta));
 let raise=0,shade=0;
 if(part==='torso'){
  const collar=band(y,.596,.646,.009),placket=band(y,.15,.61,.026)*front*band(x,-.018,.018,.007);
  const stitch=band(y,.15,.60,.02)*front*(ridge(x-.017,.003)+ridge(x+.017,.003));
  const seams=band(y,.18,.47,.035)*smooth((side-.975)/.024);
  let buttons=0;for(const by of [.235,.315,.395,.475,.555])buttons=Math.max(buttons,front*ridge(x,.010)*ridge(y-by,.010));
  raise=.0028*collar+.0027*placket+.0014*stitch+.0012*seams+.0036*buttons;
  shade=.19*collar+.15*placket+.20*stitch+.12*seams+.32*buttons;
 }else if(part==='arm'){
  const cuff=band(y,-.554,-.497,.010),edge= ridge(y+.505,.004)+ridge(y+.545,.004);
  const seam=band(y,-.49,-.10,.03)*smooth((-Math.cos(theta)-.97)/.029);
  raise=.0032*cuff+.0014*edge+.0012*seam;shade=.19*cuff+.17*edge+.12*seam;
 }else if(part==='leg'){
  const seam=band(y,-.72,-.04,.04)*smooth((side-.97)/.029);
  const knee= ridge(y+.40,.10)*smooth((z-.02)/.055);
  raise=.0014*seam;shade=.16*seam-.045*knee;
 }else if(part==='pelvis'){
  const fly=band(y,-.10,.067,.02)*front*ridge(x-.012,.009);
  raise=.0018*fly;shade=.13*fly;
 }
 return {raise:clamp(raise,0,.009),shade:clamp(shade,-.055,.48)};
}
export function constructionVertex(part,x,y,z){
 const s=garmentConstruction(part,x,y,z),r=Math.hypot(x,z);
 return {position:r>1e-8?[x+x/r*s.raise,y,z+z/r*s.raise]:[x,y,z],shade:1-s.shade};
}
