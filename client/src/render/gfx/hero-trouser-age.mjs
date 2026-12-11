/** Age correction in garment coordinates. Preserve waistband and cuffs. */
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const band=(y,lo,hi,e)=>smooth((y-lo)/e)*smooth((hi-y)/e);
export function trouserAgePoint(age,x,y,z){const a=Number.isFinite(age)?Math.max(14,Math.min(42,age)):25;
 const w=a<=25?-.075*(1-smooth((a-14)/11)):.065*smooth((a-25)/17);
 const mask=band(y,.28,.45,.045)+band(y,.57,.78,.06),center=Math.sign(x)*.1,s=1+w*mask;
 return [center+(x-center)*s,y,z*(1+w*.85*mask)];
}
